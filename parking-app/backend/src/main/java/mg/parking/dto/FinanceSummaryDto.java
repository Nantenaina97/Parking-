package mg.parking.dto;

import java.math.BigDecimal;
import java.util.List;

public record FinanceSummaryDto(BigDecimal totalRevenue,
                                BigDecimal todayRevenue,
                                BigDecimal weekRevenue,
                                BigDecimal monthRevenue,
                                BigDecimal pendingAmount,
                                long paidCount,
                                long pendingCount,
                                long refundedCount,
                                List<DashboardDto.ChartPoint> revenueSeries,
                                List<ParkingRevenueDto> revenueByParking) {

    public record ParkingRevenueDto(Long parkingId, String parkingName, BigDecimal revenue, long payments) {
    }
}
