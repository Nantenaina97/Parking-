package mg.parking.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record ReservationDto(Long id,
                             String reference,
                             Long userId,
                             String userName,
                             String userEmail,
                             Long parkingId,
                             String parkingName,
                             Long spotId,
                             String spotCode,
                             String plateNumber,
                             LocalDateTime startTime,
                             LocalDateTime endTime,
                             LocalDateTime arrivalTime,
                             LocalDateTime departureTime,
                             String status,
                             BigDecimal amount,
                             String notes,
                             LocalDateTime checkedInAt,
                             LocalDateTime checkedOutAt,
                             LocalDateTime createdAt,
                             String paymentStatus,
                             String paymentMethod) {
}
