package mg.parking.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record ParkingDto(Long id,
                         String name,
                         String address,
                         String city,
                         int capacity,
                         String description,
                         BigDecimal hourlyRate,
                         BigDecimal dailyRate,
                         LocalTime openingTime,
                         LocalTime closingTime,
                         String status,
                         String imageUrl,
                         long spotCount,
                         long freeSpots,
                         long occupiedSpots,
                         long reservedSpots,
                         double occupancyRate,
                         long activeReservations,
                         BigDecimal revenue,
                         LocalDateTime createdAt) {
}
