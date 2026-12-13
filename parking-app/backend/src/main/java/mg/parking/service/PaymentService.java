package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Parking;
import mg.parking.domain.Payment;
import mg.parking.domain.PaymentMethod;
import mg.parking.domain.PaymentStatus;
import mg.parking.domain.Reservation;
import mg.parking.domain.ReservationStatus;
import mg.parking.dto.DashboardDto;
import mg.parking.dto.FinanceSummaryDto;
import mg.parking.dto.PageResponse;
import mg.parking.dto.PaymentDto;
import mg.parking.dto.PaymentRequest;
import mg.parking.exception.BusinessException;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.ParkingRepository;
import mg.parking.repository.PaymentRepository;
import mg.parking.repository.ReservationRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Random;

@Service
public class PaymentService {

    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("dd/MM", Locale.FRANCE);

    private final PaymentRepository paymentRepository;
    private final ReservationRepository reservationRepository;
    private final ParkingRepository parkingRepository;
    private final DtoMapper mapper;
    private final ActivityService activityService;
    private final InvoiceService invoiceService;

    public PaymentService(PaymentRepository paymentRepository,
                          ReservationRepository reservationRepository,
                          ParkingRepository parkingRepository,
                          DtoMapper mapper,
                          ActivityService activityService,
                          InvoiceService invoiceService) {
        this.paymentRepository = paymentRepository;
        this.reservationRepository = reservationRepository;
        this.parkingRepository = parkingRepository;
        this.mapper = mapper;
        this.activityService = activityService;
        this.invoiceService = invoiceService;
    }

    @Transactional(readOnly = true)
    public PageResponse<PaymentDto> findAll(String search, PaymentStatus status, PaymentMethod method,
                                            Long parkingId, Long userId, int page, int size) {
        Page<Payment> result = paymentRepository.search(
                normalize(search), status, method, parkingId, userId,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                        Sort.by("createdAt").descending()));
        return new PageResponse<>(
                result.getContent().stream().map(mapper::toPaymentDto).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public PaymentDto findById(Long id, Long userId, boolean staff) {
        Payment payment = require(id);
        if (!staff && !payment.getReservation().getUser().getId().equals(userId)) {
            throw new BusinessException("Vous n'avez pas accès à ce paiement.");
        }
        return mapper.toPaymentDto(payment);
    }

    @Transactional
    public PaymentDto declare(Long reservationId, PaymentRequest request, String actorEmail, Long userId, boolean staff) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Réservation introuvable."));
        if (!staff && !reservation.getUser().getId().equals(userId)) {
            throw new BusinessException("Vous n'avez pas accès à cette réservation.");
        }
        if (reservation.getStatus() == ReservationStatus.ANNULEE) {
            throw new BusinessException("Impossible de déclarer un paiement pour une réservation annulée.");
        }
        Payment payment = paymentRepository.findByReservationId(reservationId).orElseGet(() -> {
            Payment created = new Payment();
            created.setReference(generateReference());
            created.setReservation(reservation);
            return created;
        });
        if (payment.getStatus() == PaymentStatus.PAYE) {
            throw new BusinessException("Ce paiement est déjà validé.");
        }
        payment.setMethod(request.method());
        payment.setTransactionRef(request.transactionRef());
        payment.setNotes(request.notes());
        payment.setAmount(reservation.getAmount());
        payment.setStatus(PaymentStatus.EN_ATTENTE);
        paymentRepository.save(payment);
        activityService.log(actorEmail, ActivityType.PAIEMENT, "Paiement déclaré",
                "Paiement " + payment.getReference() + " déclaré en " + request.method().name()
                        + " pour " + reservation.getReference() + ".");
        return mapper.toPaymentDto(payment);
    }

    /**
     * Validation réelle du paiement : c'est la seule opération qui passe le statut à PAYE.
     */
    @Transactional
    public PaymentDto validate(Long id, String actorEmail) {
        Payment payment = require(id);
        if (payment.getStatus() == PaymentStatus.PAYE) {
            throw new BusinessException("Ce paiement est déjà validé.");
        }
        if (payment.getStatus() == PaymentStatus.ANNULE) {
            throw new BusinessException("Impossible de valider un paiement annulé.");
        }
        payment.setStatus(PaymentStatus.PAYE);
        payment.setPaidAt(LocalDateTime.now());
        payment.setValidatedBy(actorEmail);
        paymentRepository.save(payment);
        activityService.log(actorEmail, ActivityType.PAIEMENT, "Paiement encaissé",
                payment.getAmount() + " Ar encaissés (" + payment.getMethod().name()
                        + ") pour " + payment.getReservation().getReference() + ".");
        return mapper.toPaymentDto(payment);
    }

    @Transactional
    public PaymentDto refund(Long id, String actorEmail) {
        Payment payment = require(id);
        if (payment.getStatus() != PaymentStatus.PAYE) {
            throw new BusinessException("Seul un paiement encaissé peut être remboursé.");
        }
        payment.setStatus(PaymentStatus.REMBOURSE);
        paymentRepository.save(payment);
        activityService.log(actorEmail, ActivityType.PAIEMENT, "Paiement remboursé",
                payment.getReference() + " a été remboursé (" + payment.getAmount() + " Ar).");
        return mapper.toPaymentDto(payment);
    }

    @Transactional(readOnly = true)
    public FinanceSummaryDto summary(Long parkingId) {
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        LocalDateTime startOfWeek = startOfDay.minusDays(6);
        LocalDateTime startOfMonth = LocalDate.now().withDayOfMonth(1).atStartOfDay();

        BigDecimal total = paymentRepository.sumTotalRevenue();
        BigDecimal today = paymentRepository.sumRevenueBetween(startOfDay, startOfDay.plusDays(1));
        BigDecimal week = paymentRepository.sumRevenueBetween(startOfWeek, startOfDay.plusDays(1));
        BigDecimal month = paymentRepository.sumRevenueBetween(startOfMonth, startOfDay.plusDays(1));

        BigDecimal pending = paymentRepository.findAll().stream()
                .filter(payment -> payment.getStatus() == PaymentStatus.EN_ATTENTE)
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<DashboardDto.ChartPoint> series = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = LocalDate.now().minusDays(i);
            BigDecimal amount = paymentRepository.sumRevenueBetween(day.atStartOfDay(), day.plusDays(1).atStartOfDay());
            series.add(new DashboardDto.ChartPoint(day.format(DAY_LABEL), amount.setScale(2, RoundingMode.HALF_UP).doubleValue()));
        }

        List<FinanceSummaryDto.ParkingRevenueDto> byParking = new ArrayList<>();
        for (Parking parking : parkingRepository.findAll(Sort.by("name").ascending())) {
            long count = paymentRepository.search(null, PaymentStatus.PAYE, null, parking.getId(), null,
                    PageRequest.of(0, 1)).getTotalElements();
            byParking.add(new FinanceSummaryDto.ParkingRevenueDto(
                    parking.getId(), parking.getName(),
                    paymentRepository.sumRevenueByParking(parking.getId()), count));
        }

        return new FinanceSummaryDto(total, today, week, month, pending,
                paymentRepository.countByStatus(PaymentStatus.PAYE),
                paymentRepository.countByStatus(PaymentStatus.EN_ATTENTE),
                paymentRepository.countByStatus(PaymentStatus.REMBOURSE),
                series, byParking);
    }

    @Transactional(readOnly = true)
    public byte[] invoice(Long reservationId, String actorEmail, Long userId, boolean staff) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Réservation introuvable."));
        if (!staff && !reservation.getUser().getId().equals(userId)) {
            throw new BusinessException("Vous n'avez pas accès à cette facture.");
        }
        Payment payment = paymentRepository.findByReservationId(reservationId).orElse(null);
        return invoiceService.buildInvoice(reservation, payment);
    }

    public Payment require(Long id) {
        return paymentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Paiement introuvable (id " + id + ")."));
    }

    private String generateReference() {
        Random random = new Random();
        String reference;
        do {
            reference = "PAY-" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"))
                    + "-" + String.format("%04d", random.nextInt(10000));
        } while (paymentRepository.findByReference(reference).isPresent());
        return reference;
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
