package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Parking;
import mg.parking.domain.ParkingSpot;
import mg.parking.domain.ParkingStatus;
import mg.parking.domain.Payment;
import mg.parking.domain.PaymentMethod;
import mg.parking.domain.PaymentStatus;
import mg.parking.domain.Reservation;
import mg.parking.domain.ReservationStatus;
import mg.parking.domain.Role;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.User;
import mg.parking.dto.PageResponse;
import mg.parking.dto.ReservationDto;
import mg.parking.dto.ReservationRequest;
import mg.parking.dto.SpotDto;
import mg.parking.exception.BusinessException;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.ParkingSpotRepository;
import mg.parking.repository.PaymentRepository;
import mg.parking.repository.ReservationRepository;
import mg.parking.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Random;

@Service
public class ReservationService {

    private static final DateTimeFormatter DATE_KEY = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final ReservationRepository reservationRepository;
    private final ParkingSpotRepository spotRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final ParkingService parkingService;
    private final SpotService spotService;
    private final PricingService pricingService;
    private final DtoMapper mapper;
    private final ActivityService activityService;

    public ReservationService(ReservationRepository reservationRepository,
                              ParkingSpotRepository spotRepository,
                              PaymentRepository paymentRepository,
                              UserRepository userRepository,
                              ParkingService parkingService,
                              SpotService spotService,
                              PricingService pricingService,
                              DtoMapper mapper,
                              ActivityService activityService) {
        this.reservationRepository = reservationRepository;
        this.spotRepository = spotRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.parkingService = parkingService;
        this.spotService = spotService;
        this.pricingService = pricingService;
        this.mapper = mapper;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public PageResponse<ReservationDto> findAll(String search, ReservationStatus status, Long parkingId,
                                                Long userId, int page, int size) {
        Page<Reservation> result = reservationRepository.search(
                normalize(search), status, parkingId, userId,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by("createdAt").descending()));
        return new PageResponse<>(
                result.getContent().stream().map(this::toDto).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public List<ReservationDto> findByUser(Long userId) {
        return reservationRepository.search(null, null, null, userId,
                        PageRequest.of(0, 100, Sort.by("createdAt").descending()))
                .getContent().stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public ReservationDto findById(Long id, String actorEmail, boolean staff) {
        Reservation reservation = require(id);
        assertCanRead(reservation, actorEmail, staff);
        return toDto(reservation);
    }

    @Transactional(readOnly = true)
    public List<SpotDto> availability(Long parkingId, LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null || !end.isAfter(start)) {
            throw new BusinessException("Veuillez fournir un créneau valide (départ après arrivée).");
        }
        Parking parking = parkingService.require(parkingId);
        if (parking.getStatus() != ParkingStatus.ACTIF) {
            throw new BusinessException("Ce parking n'est pas ouvert à la réservation.");
        }
        return spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(parkingId).stream()
                .filter(ParkingSpot::isActive)
                .filter(spot -> reservationRepository.countOverlapping(spot.getId(), start, end) == 0)
                .map(mapper::toSpotDto)
                .toList();
    }

    @Transactional
    public ReservationDto create(ReservationRequest request, String actorEmail, boolean staff) {
        User actor = requireUser(actorEmail);
        User target = actor;
        if (staff && request.userId() != null && !request.userId().equals(actor.getId())) {
            target = requireUserById(request.userId());
        }
        Parking parking = parkingService.require(request.parkingId());
        if (parking.getStatus() != ParkingStatus.ACTIF) {
            throw new BusinessException("Ce parking est inactif : aucune réservation possible.");
        }

        // Verrou pessimiste : empêche deux réservations simultanées sur la même place.
        ParkingSpot spot = spotRepository.findByIdForUpdate(request.spotId())
                .orElseThrow(() -> new ResourceNotFoundException("Place introuvable."));
        if (!spot.getParking().getId().equals(parking.getId())) {
            throw new BusinessException("La place choisie n'appartient pas à ce parking.");
        }
        if (!spot.isActive()) {
            throw new BusinessException("Cette place est hors service.");
        }

        LocalDateTime start = request.startTime();
        LocalDateTime end = request.endTime();
        if (!end.isAfter(start)) {
            throw new BusinessException("La date de départ doit être postérieure à la date d'arrivée.");
        }
        if (end.isBefore(LocalDateTime.now())) {
            throw new BusinessException("La réservation ne peut pas se terminer dans le passé.");
        }
        if (reservationRepository.existsOverlapping(spot.getId(), start, end, null)) {
            throw new BusinessException("Cette place est déjà réservée sur ce créneau. Choisissez un autre créneau ou une autre place.");
        }

        Reservation reservation = new Reservation();
        reservation.setReference(generateReference());
        reservation.setUser(target);
        reservation.setParking(parking);
        reservation.setSpot(spot);
        reservation.setPlateNumber(request.plateNumber().trim().toUpperCase(Locale.ROOT));
        reservation.setStartTime(start);
        reservation.setEndTime(end);
        reservation.setArrivalTime(start);
        reservation.setDepartureTime(end);
        reservation.setNotes(request.notes());
        reservation.setStatus(ReservationStatus.EN_ATTENTE);
        reservation.setAmount(pricingService.calculate(parking, spot, start, end));
        reservationRepository.save(reservation);

        Payment payment = new Payment();
        payment.setReference(generatePaymentReference());
        payment.setReservation(reservation);
        payment.setAmount(reservation.getAmount());
        payment.setMethod(PaymentMethod.ESPECES);
        payment.setStatus(PaymentStatus.EN_ATTENTE);
        paymentRepository.save(payment);

        spotService.refreshStatus(spot.getId());

        activityService.log(actorEmail, ActivityType.RESERVATION, "Nouvelle réservation",
                reservation.getReference() + " — place " + spot.getCode() + " à " + parking.getName()
                        + " pour " + reservation.getPlateNumber() + ".");

        return toDto(reservation);
    }

    @Transactional
    public ReservationDto update(Long id, ReservationRequest request, String actorEmail, boolean staff) {
        Reservation reservation = require(id);
        assertCanEdit(reservation, actorEmail, staff);

        Parking parking = parkingService.require(request.parkingId());
        ParkingSpot spot = spotRepository.findByIdForUpdate(request.spotId())
                .orElseThrow(() -> new ResourceNotFoundException("Place introuvable."));
        if (!spot.getParking().getId().equals(parking.getId())) {
            throw new BusinessException("La place choisie n'appartient pas à ce parking.");
        }
        if (!request.endTime().isAfter(request.startTime())) {
            throw new BusinessException("La date de départ doit être postérieure à la date d'arrivée.");
        }
        if (reservationRepository.existsOverlapping(spot.getId(), request.startTime(), request.endTime(), id)) {
            throw new BusinessException("Cette place est déjà réservée sur ce créneau.");
        }

        reservation.setParking(parking);
        reservation.setSpot(spot);
        reservation.setPlateNumber(request.plateNumber().trim().toUpperCase(Locale.ROOT));
        reservation.setStartTime(request.startTime());
        reservation.setEndTime(request.endTime());
        reservation.setArrivalTime(request.startTime());
        reservation.setDepartureTime(request.endTime());
        reservation.setNotes(request.notes());
        reservation.setAmount(pricingService.calculate(parking, spot, request.startTime(), request.endTime()));
        reservationRepository.save(reservation);

        paymentRepository.findByReservationId(id)
                .filter(payment -> payment.getStatus() == PaymentStatus.EN_ATTENTE)
                .ifPresent(payment -> {
                    payment.setAmount(reservation.getAmount());
                    paymentRepository.save(payment);
                });

        spotService.refreshStatus(spot.getId());
        activityService.log(actorEmail, ActivityType.RESERVATION, "Réservation modifiée",
                reservation.getReference() + " a été mise à jour.");
        return toDto(reservation);
    }

    @Transactional
    public ReservationDto confirm(Long id, String actorEmail) {
        Reservation reservation = require(id);
        if (reservation.getStatus() != ReservationStatus.EN_ATTENTE) {
            throw new BusinessException("Seule une réservation en attente peut être confirmée.");
        }
        reservation.setStatus(ReservationStatus.CONFIRMEE);
        reservationRepository.save(reservation);
        spotService.refreshStatus(reservation.getSpot().getId());
        activityService.log(actorEmail, ActivityType.RESERVATION, "Réservation confirmée",
                reservation.getReference() + " est confirmée.");
        return toDto(reservation);
    }

    @Transactional
    public ReservationDto checkIn(Long id, String actorEmail) {
        Reservation reservation = require(id);
        if (reservation.getStatus() != ReservationStatus.CONFIRMEE
                && reservation.getStatus() != ReservationStatus.EN_ATTENTE) {
            throw new BusinessException("L'entrée ne peut être enregistrée que pour une réservation en attente ou confirmée.");
        }
        reservation.setStatus(ReservationStatus.EN_COURS);
        reservation.setCheckedInAt(LocalDateTime.now());
        reservationRepository.save(reservation);
        reservation.getSpot().setStatus(SpotStatus.OCCUPEE);
        spotRepository.save(reservation.getSpot());
        activityService.log(actorEmail, ActivityType.RESERVATION, "Entrée enregistrée",
                reservation.getPlateNumber() + " est entré (place " + reservation.getSpot().getCode() + ").");
        return toDto(reservation);
    }

    @Transactional
    public ReservationDto checkOut(Long id, String actorEmail) {
        Reservation reservation = require(id);
        if (reservation.getStatus() != ReservationStatus.EN_COURS) {
            throw new BusinessException("La sortie ne peut être enregistrée que pour un véhicule en cours de stationnement.");
        }
        LocalDateTime now = LocalDateTime.now();
        reservation.setStatus(ReservationStatus.TERMINEE);
        reservation.setCheckedOutAt(now);
        LocalDateTime billedFrom = reservation.getCheckedInAt() != null
                ? reservation.getCheckedInAt() : reservation.getStartTime();
        if (!now.isAfter(billedFrom)) {
            now = billedFrom.plusMinutes(1);
        }
        reservation.setAmount(pricingService.calculate(reservation.getParking(), reservation.getSpot(), billedFrom, now));
        reservation.setDepartureTime(now);
        reservationRepository.save(reservation);

        Payment payment = paymentRepository.findByReservationId(id).orElse(null);
        if (payment == null) {
            payment = new Payment();
            payment.setReference(generatePaymentReference());
            payment.setReservation(reservation);
            payment.setMethod(PaymentMethod.ESPECES);
            payment.setStatus(PaymentStatus.EN_ATTENTE);
        }
        if (payment.getStatus() != PaymentStatus.PAYE) {
            payment.setAmount(reservation.getAmount());
            payment.setStatus(PaymentStatus.EN_ATTENTE);
        }
        paymentRepository.save(payment);

        spotService.refreshStatus(reservation.getSpot().getId());
        activityService.log(actorEmail, ActivityType.RESERVATION, "Sortie enregistrée",
                reservation.getPlateNumber() + " est sorti. Montant : " + reservation.getAmount() + " Ar.");
        return toDto(reservation);
    }

    @Transactional
    public ReservationDto cancel(Long id, String actorEmail, boolean staff) {
        Reservation reservation = require(id);
        assertCanEdit(reservation, actorEmail, staff);
        if (reservation.getStatus() == ReservationStatus.EN_COURS
                || reservation.getStatus() == ReservationStatus.TERMINEE) {
            throw new BusinessException("Cette réservation ne peut plus être annulée.");
        }
        if (reservation.getStatus() == ReservationStatus.ANNULEE) {
            return toDto(reservation);
        }
        reservation.setStatus(ReservationStatus.ANNULEE);
        reservationRepository.save(reservation);
        paymentRepository.findByReservationId(id)
                .filter(payment -> payment.getStatus() == PaymentStatus.EN_ATTENTE)
                .ifPresent(payment -> {
                    payment.setStatus(PaymentStatus.ANNULE);
                    paymentRepository.save(payment);
                });
        spotService.refreshStatus(reservation.getSpot().getId());
        activityService.log(actorEmail, ActivityType.RESERVATION, "Réservation annulée",
                reservation.getReference() + " a été annulée.");
        return toDto(reservation);
    }

    @Transactional(readOnly = true)
    public Reservation require(Long id) {
        return reservationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Réservation introuvable (id " + id + ")."));
    }

    public ReservationDto toDto(Reservation reservation) {
        Payment payment = paymentRepository.findByReservationId(reservation.getId()).orElse(null);
        return mapper.toReservationDto(reservation, payment);
    }

    private void assertCanRead(Reservation reservation, String actorEmail, boolean staff) {
        if (!staff && !reservation.getUser().getEmail().equalsIgnoreCase(actorEmail)) {
            throw new BusinessException("Vous n'avez pas accès à cette réservation.");
        }
    }

    private void assertCanEdit(Reservation reservation, String actorEmail, boolean staff) {
        if (!staff) {
            if (!reservation.getUser().getEmail().equalsIgnoreCase(actorEmail)) {
                throw new BusinessException("Vous n'avez pas accès à cette réservation.");
            }
            if (reservation.getStatus() == ReservationStatus.TERMINEE
                    || reservation.getStatus() == ReservationStatus.ANNULEE) {
                throw new BusinessException("Cette réservation ne peut plus être modifiée.");
            }
        }
    }

    private User requireUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable."));
    }

    private User requireUserById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Client introuvable (id " + id + ")."));
    }

    private String generateReference() {
        Random random = new Random();
        String reference;
        do {
            reference = "RES-" + LocalDate.now().format(DATE_KEY) + "-"
                    + String.format("%04d", random.nextInt(10000));
        } while (reservationRepository.findByReference(reference).isPresent());
        return reference;
    }

    private String generatePaymentReference() {
        Random random = new Random();
        String reference;
        do {
            reference = "PAY-" + LocalDate.now().format(DATE_KEY) + "-"
                    + String.format("%04d", random.nextInt(10000));
        } while (paymentRepository.findByReference(reference).isPresent());
        return reference;
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public boolean isStaff(Role role) {
        return role == Role.ADMIN || role == Role.GESTIONNAIRE;
    }

    public BigDecimal computeAmount(Reservation reservation) {
        return reservation.getAmount();
    }
}
