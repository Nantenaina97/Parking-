package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Parking;
import mg.parking.domain.ParkingStatus;
import mg.parking.domain.SpotStatus;
import mg.parking.dto.PageResponse;
import mg.parking.dto.ParkingDto;
import mg.parking.dto.ParkingOptionDto;
import mg.parking.dto.ParkingRequest;
import mg.parking.exception.BusinessException;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.ParkingRepository;
import mg.parking.repository.ParkingSpotRepository;
import mg.parking.repository.PaymentRepository;
import mg.parking.repository.ReservationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.List;

@Service
public class ParkingService {

    private final ParkingRepository parkingRepository;
    private final ParkingSpotRepository spotRepository;
    private final ReservationRepository reservationRepository;
    private final PaymentRepository paymentRepository;
    private final DtoMapper mapper;
    private final ActivityService activityService;

    public ParkingService(ParkingRepository parkingRepository,
                          ParkingSpotRepository spotRepository,
                          ReservationRepository reservationRepository,
                          PaymentRepository paymentRepository,
                          DtoMapper mapper,
                          ActivityService activityService) {
        this.parkingRepository = parkingRepository;
        this.spotRepository = spotRepository;
        this.reservationRepository = reservationRepository;
        this.paymentRepository = paymentRepository;
        this.mapper = mapper;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public PageResponse<ParkingDto> findAll(String search, ParkingStatus status, int page, int size) {
        Page<Parking> result = parkingRepository.search(
                normalize(search), status,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 60), Sort.by("name").ascending()));
        return new PageResponse<>(
                result.getContent().stream().map(this::toDto).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<ParkingDto> findAllForSelect() {
        return parkingRepository.findAll(Sort.by("name").ascending()).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<ParkingDto> publicList() {
        return parkingRepository.findByStatusOrderByNameAsc(ParkingStatus.ACTIF).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<ParkingOptionDto> options() {
        return parkingRepository.findAll(Sort.by("name").ascending()).stream().map(mapper::toOption).toList();
    }

    @Transactional(readOnly = true)
    public ParkingDto findById(Long id) {
        return toDto(require(id));
    }

    @Transactional
    public ParkingDto create(ParkingRequest request, String actor) {
        if (parkingRepository.existsByNameIgnoreCase(request.name().trim())) {
            throw new BusinessException("Un parking porte déjà ce nom.");
        }
        Parking parking = new Parking();
        apply(parking, request);
        parkingRepository.save(parking);
        activityService.log(actor, ActivityType.PARKING, "Parking créé",
                parking.getName() + " (" + parking.getCapacity() + " places) a été ajouté.");
        return toDto(parking);
    }

    @Transactional
    public ParkingDto update(Long id, ParkingRequest request, String actor) {
        Parking parking = require(id);
        if (!parking.getName().equalsIgnoreCase(request.name().trim())
                && parkingRepository.existsByNameIgnoreCase(request.name().trim())) {
            throw new BusinessException("Un parking porte déjà ce nom.");
        }
        apply(parking, request);
        parkingRepository.save(parking);
        activityService.log(actor, ActivityType.PARKING, "Parking modifié",
                "Les informations de " + parking.getName() + " ont été mises à jour.");
        return toDto(parking);
    }

    @Transactional
    public void delete(Long id, String actor) {
        Parking parking = require(id);
        if (reservationRepository.countByParkingId(id) > 0) {
            throw new BusinessException("Impossible de supprimer ce parking : des réservations y sont rattachées.");
        }
        parkingRepository.delete(parking);
        activityService.log(actor, ActivityType.PARKING, "Parking supprimé",
                parking.getName() + " a été supprimé.");
    }

    public Parking require(Long id) {
        return parkingRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Parking introuvable (id " + id + ")."));
    }

    public ParkingDto toDto(Parking parking) {
        long total = spotRepository.countByParkingId(parking.getId());
        long free = spotRepository.countByParkingIdAndStatus(parking.getId(), SpotStatus.LIBRE);
        long occupied = spotRepository.countByParkingIdAndStatus(parking.getId(), SpotStatus.OCCUPEE);
        long reserved = spotRepository.countByParkingIdAndStatus(parking.getId(), SpotStatus.RESERVEE);
        long activeReservations = reservationRepository.countByParkingIdAndStatus(parking.getId(),
                mg.parking.domain.ReservationStatus.EN_COURS)
                + reservationRepository.countByParkingIdAndStatus(parking.getId(),
                mg.parking.domain.ReservationStatus.CONFIRMEE)
                + reservationRepository.countByParkingIdAndStatus(parking.getId(),
                mg.parking.domain.ReservationStatus.EN_ATTENTE);
        BigDecimal revenue = paymentRepository.sumRevenueByParking(parking.getId());
        return mapper.toParkingDto(parking, total, free, occupied, reserved, activeReservations, revenue);
    }

    private void apply(Parking parking, ParkingRequest request) {
        parking.setName(request.name().trim());
        parking.setAddress(request.address().trim());
        parking.setCity(request.city());
        parking.setCapacity(request.capacity());
        parking.setDescription(request.description());
        parking.setHourlyRate(request.hourlyRate() == null ? BigDecimal.ZERO : request.hourlyRate());
        parking.setDailyRate(request.dailyRate());
        parking.setOpeningTime(request.openingTime() == null ? LocalTime.of(6, 0) : request.openingTime());
        parking.setClosingTime(request.closingTime() == null ? LocalTime.of(23, 0) : request.closingTime());
        parking.setStatus(request.status() == null ? ParkingStatus.ACTIF : request.status());
        parking.setImageUrl(request.imageUrl());
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
