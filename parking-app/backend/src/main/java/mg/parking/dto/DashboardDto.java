package mg.parking.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardDto(long totalParkings,
                           long totalSpots,
                           long freeSpots,
                           long occupiedSpots,
                           long reservedSpots,
                           long activeReservations,
                           long totalReservations,
                           long totalUsers,
                           long totalClients,
                           BigDecimal totalRevenue,
                           BigDecimal todayRevenue,
                           BigDecimal weekRevenue,
                           BigDecimal monthRevenue,
                           double occupancyRate,
                           List<ChartPoint> revenueSeries,
                           List<ChartPoint> reservationSeries,
                           List<ParkingStat> parkingStats,
                           List<ReservationDto> latestReservations,
                           List<ActivityDto> activities) {

    public record ChartPoint(String label, double value) {
    }

    public record ParkingStat(Long id,
                              String name,
                              String city,
                              long totalSpots,
                              long freeSpots,
                              long occupiedSpots,
                              long reservedSpots,
                              double occupancyRate,
                              long reservations,
                              BigDecimal revenue) {
    }
}
