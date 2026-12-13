package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Parking;
import mg.parking.domain.ParkingPlan;
import mg.parking.domain.ParkingSpot;
import mg.parking.domain.Reservation;
import mg.parking.domain.ReservationStatus;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.SpotType;
import mg.parking.dto.BulkSpotsRequest;
import mg.parking.dto.PageResponse;
import mg.parking.dto.SpotDto;
import mg.parking.dto.SpotRequest;
import mg.parking.exception.BusinessException;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.ParkingPlanRepository;
import mg.parking.repository.ParkingSpotRepository;
import mg.parking.repository.ReservationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Service
public class SpotService {

    private final ParkingSpotRepository spotRepository;
    private final ParkingPlanRepository planRepository;
    private final ReservationRepository reservationRepository;
    private final ParkingService parkingService;
    private final DtoMapper mapper;
    private final ActivityService activityService;

    public SpotService(ParkingSpotRepository spotRepository,
                       ParkingPlanRepository planRepository,
                       ReservationRepository reservationRepository,
                       ParkingService parkingService,
                       DtoMapper mapper,
                       ActivityService activityService) {
        this.spotRepository = spotRepository;
        this.planRepository = planRepository;
        this.reservationRepository = reservationRepository;
        this.parkingService = parkingService;
        this.mapper = mapper;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public List<SpotDto> gridByParking(Long parkingId) {
        parkingService.require(parkingId);
        return spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(parkingId)
                .stream().map(mapper::toSpotDto).toList();
    }

    @Transactional(readOnly = true)
    public List<SpotDto> freeByParking(Long parkingId) {
        parkingService.require(parkingId);
        return spotRepository.findByParkingIdAndStatusOrderByRowIndexAscColumnIndexAsc(parkingId, SpotStatus.LIBRE)
                .stream().map(mapper::toSpotDto).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<SpotDto> findAll(Long parkingId, SpotStatus status, SpotType type,
                                         String search, int page, int size) {
        Page<ParkingSpot> result = spotRepository.search(
                parkingId, status, type, normalize(search),
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 200),
                        Sort.by("parking.name").ascending().and(Sort.by("rowIndex").ascending())
                                .and(Sort.by("columnIndex").ascending())));
        return new PageResponse<>(
                result.getContent().stream().map(mapper::toSpotDto).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public SpotDto findById(Long id) {
        return mapper.toSpotDto(require(id));
    }

    @Transactional
    public SpotDto create(SpotRequest request, String actor) {
        Parking parking = parkingService.require(request.parkingId());
        String code = request.code().trim().toUpperCase();
        if (spotRepository.findByParkingIdAndCodeIgnoreCase(parking.getId(), code).isPresent()) {
            throw new BusinessException("La place " + code + " existe déjà dans ce parking.");
        }
        ParkingSpot spot = new ParkingSpot();
        spot.setParking(parking);
        spot.setPlan(resolvePlan(request.planId(), parking.getId()));
        spot.setCode(code);
        spot.setZone(request.zone());
        spot.setRowIndex(request.rowIndex());
        spot.setColumnIndex(request.columnIndex());
        spot.setType(request.type() == null ? SpotType.STANDARD : request.type());
        spot.setStatus(request.status() == null ? SpotStatus.LIBRE : request.status());
        spot.setHourlyRate(request.hourlyRate());
        spot.setActive(request.active() == null || request.active());
        spotRepository.save(spot);
        activityService.log(actor, ActivityType.PLACE, "Place ajoutée",
                "La place " + code + " a été créée dans " + parking.getName() + ".");
        return mapper.toSpotDto(spot);
    }

    @Transactional
    public SpotDto update(Long id, SpotRequest request, String actor) {
        ParkingSpot spot = require(id);
        Parking parking = parkingService.require(request.parkingId());
        String code = request.code().trim().toUpperCase();
        spotRepository.findByParkingIdAndCodeIgnoreCase(parking.getId(), code)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw new BusinessException("La place " + code + " existe déjà dans ce parking.");
                });
        spot.setParking(parking);
        spot.setPlan(resolvePlan(request.planId(), parking.getId()));
        spot.setCode(code);
        spot.setZone(request.zone());
        spot.setRowIndex(request.rowIndex());
        spot.setColumnIndex(request.columnIndex());
        spot.setType(request.type() == null ? spot.getType() : request.type());
        spot.setHourlyRate(request.hourlyRate());
        spot.setActive(request.active() == null || request.active());
        if (request.status() != null && spot.getStatus() == SpotStatus.LIBRE) {
            spot.setStatus(request.status());
        }
        spotRepository.save(spot);
        activityService.log(actor, ActivityType.PLACE, "Place modifiée",
                "La place " + code + " a été mise à jour.");
        return mapper.toSpotDto(spot);
    }

    @Transactional
    public void delete(Long id, String actor) {
        ParkingSpot spot = require(id);
        if (reservationRepository.existsBySpotIdAndStatusIn(id, List.of(ReservationStatus.EN_ATTENTE,
                ReservationStatus.CONFIRMEE, ReservationStatus.EN_COURS))) {
            throw new BusinessException("Impossible de supprimer cette place : des réservations actives y sont liées.");
        }
        spotRepository.delete(spot);
        activityService.log(actor, ActivityType.PLACE, "Place supprimée",
                "La place " + spot.getCode() + " a été supprimée.");
    }

    @Transactional
    public List<SpotDto> createBulk(BulkSpotsRequest request, String actor) {
        Parking parking = parkingService.require(request.parkingId());
        ParkingPlan plan = resolvePlan(request.planId(), parking.getId());
        String prefix = request.prefix().trim().toUpperCase();
        SpotType type = request.type() == null ? SpotType.STANDARD : request.type();
        List<ParkingSpot> created = new ArrayList<>();
        int index = 1;
        for (int row = 0; row < request.rows(); row++) {
            for (int column = 0; column < request.columns(); column++) {
                String code = prefix + "-" + String.format("%02d", index++);
                if (spotRepository.findByParkingIdAndCodeIgnoreCase(parking.getId(), code).isPresent()) {
                    continue;
                }
                ParkingSpot spot = new ParkingSpot();
                spot.setParking(parking);
                spot.setPlan(plan);
                spot.setCode(code);
                spot.setZone(request.zone());
                spot.setRowIndex(row);
                spot.setColumnIndex(column);
                spot.setType(type);
                spot.setStatus(SpotStatus.LIBRE);
                created.add(spot);
            }
        }
        if (created.isEmpty()) {
            throw new BusinessException("Aucune place n'a été créée : tous les numéros existent déjà.");
        }
        spotRepository.saveAll(created);
        activityService.log(actor, ActivityType.PLACE, "Places générées",
                created.size() + " places ont été ajoutées à " + parking.getName() + ".");
        return created.stream().map(mapper::toSpotDto).toList();
    }

    /**
     * Recalcule le statut physique d'une place à partir des réservations en cours.
     */
    @Transactional
    public void refreshStatus(Long spotId) {
        ParkingSpot spot = require(spotId);
        LocalDateTime now = LocalDateTime.now();
        List<Reservation> ongoing = reservationRepository.findOngoingForSpot(
                spotId, List.of(ReservationStatus.EN_COURS), now);
        List<Reservation> confirmed = reservationRepository.findOngoingForSpot(
                spotId, List.of(ReservationStatus.CONFIRMEE), now);
        if (!ongoing.isEmpty()) {
            spot.setStatus(SpotStatus.OCCUPEE);
        } else if (!confirmed.isEmpty()) {
            spot.setStatus(SpotStatus.RESERVEE);
        } else {
            spot.setStatus(SpotStatus.LIBRE);
        }
        spotRepository.save(spot);
    }

    public ParkingSpot require(Long id) {
        return spotRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Place introuvable (id " + id + ")."));
    }

    private ParkingPlan resolvePlan(Long planId, Long parkingId) {
        if (planId == null) {
            return null;
        }
        ParkingPlan plan = planRepository.findById(planId)
                .orElseThrow(() -> new ResourceNotFoundException("Plan introuvable (id " + planId + ")."));
        if (plan.getParking() != null && !plan.getParking().getId().equals(parkingId)) {
            throw new BusinessException("Ce plan appartient à un autre parking.");
        }
        return plan;
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
