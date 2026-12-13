package mg.parking.service;

import mg.parking.domain.Parking;
import mg.parking.domain.Payment;
import mg.parking.domain.Reservation;
import mg.parking.domain.ReservationStatus;
import mg.parking.domain.Role;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.User;
import mg.parking.dto.DashboardDto;
import mg.parking.repository.ParkingRepository;
import mg.parking.repository.ParkingSpotRepository;
import mg.parking.repository.PaymentRepository;
import mg.parking.repository.ReservationRepository;
import mg.parking.repository.UserRepository;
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

@Service
public class DashboardService {

    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("dd/MM", Locale.FRANCE);

    private final ParkingRepository parkingRepository;
    private final ParkingSpotRepository spotRepository;
    private final ReservationRepository reservationRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final DtoMapper mapper;
    private final ActivityService activityService;

    public DashboardService(ParkingRepository parkingRepository,
                            ParkingSpotRepository spotRepository,
                            ReservationRepository reservationRepository,
                            PaymentRepository paymentRepository,
                            UserRepository userRepository,
                            DtoMapper mapper,
                            ActivityService activityService) {
        this.parkingRepository = parkingRepository;
        this.spotRepository = spotRepository;
        this.reservationRepository = reservationRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.mapper = mapper;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public DashboardDto stats() {
        LocalDateTime startOfDay = LocalDate.now().atStartOfDay();
        LocalDateTime startOfWeek = startOfDay.minusDays(6);
        LocalDateTime startOfMonth = LocalDate.now().withDayOfMonth(1).atStartOfDay();

        long totalSpots = spotRepository.count();
        long freeSpots = spotRepository.countByStatus(SpotStatus.LIBRE);
        long occupiedSpots = spotRepository.countByStatus(SpotStatus.OCCUPEE);
        long reservedSpots = spotRepository.countByStatus(SpotStatus.RESERVEE);
        long activeReservations = reservationRepository.countByStatus(ReservationStatus.EN_ATTENTE)
                + reservationRepository.countByStatus(ReservationStatus.CONFIRMEE)
                + reservationRepository.countByStatus(ReservationStatus.EN_COURS);
        double occupancy = totalSpots > 0
                ? Math.round(((double) (occupiedSpots + reservedSpots) / totalSpots) * 1000.0) / 10.0
                : 0.0;

        List<DashboardDto.ChartPoint> revenueSeries = new ArrayList<>();
        List<DashboardDto.ChartPoint> reservationSeries = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = LocalDate.now().minusDays(i);
            LocalDateTime from = day.atStartOfDay();
            LocalDateTime to = day.plusDays(1).atStartOfDay();
            BigDecimal revenue = paymentRepository.sumRevenueBetween(from, to).setScale(2, RoundingMode.HALF_UP);
            revenueSeries.add(new DashboardDto.ChartPoint(day.format(DAY_LABEL), revenue.doubleValue()));
            reservationSeries.add(new DashboardDto.ChartPoint(day.format(DAY_LABEL),
                    reservationRepository.countByCreatedAtBetween(from, to)));
        }

        List<DashboardDto.ParkingStat> parkingStats = new ArrayList<>();
        for (Parking parking : parkingRepository.findAll(Sort.by("name").ascending())) {
            long total = spotRepository.countByParkingId(parking.getId());
            long free = spotRepository.countByParkingIdAndStatus(parking.getId(), SpotStatus.LIBRE);
            long occupied = spotRepository.countByParkingIdAndStatus(parking.getId(), SpotStatus.OCCUPEE);
            long reserved = spotRepository.countByParkingIdAndStatus(parking.getId(), SpotStatus.RESERVEE);
            double rate = total > 0 ? Math.round(((double) (occupied + reserved) / total) * 1000.0) / 10.0 : 0.0;
            parkingStats.add(new DashboardDto.ParkingStat(
                    parking.getId(), parking.getName(), parking.getCity(),
                    total, free, occupied, reserved, rate,
                    reservationRepository.countByParkingId(parking.getId()),
                    paymentRepository.sumRevenueByParking(parking.getId())));
        }

        List<Reservation> latest = reservationRepository.findTop10ByOrderByCreatedAtDesc();
        List<mg.parking.dto.ReservationDto> latestDtos = latest.stream()
                .map(reservation -> mapper.toReservationDto(reservation,
                        paymentRepository.findByReservationId(reservation.getId()).orElse((Payment) null)))
                .toList();

        return new DashboardDto(
                parkingRepository.count(),
                totalSpots,
                freeSpots,
                occupiedSpots,
                reservedSpots,
                activeReservations,
                reservationRepository.count(),
                userRepository.count(),
                userRepository.countByRole(Role.CLIENT),
                paymentRepository.sumTotalRevenue(),
                paymentRepository.sumRevenueBetween(startOfDay, startOfDay.plusDays(1)),
                paymentRepository.sumRevenueBetween(startOfWeek, startOfDay.plusDays(1)),
                paymentRepository.sumRevenueBetween(startOfMonth, startOfDay.plusDays(1)),
                occupancy,
                revenueSeries,
                reservationSeries,
                parkingStats,
                latestDtos,
                activityService.recent()
        );
    }
}
