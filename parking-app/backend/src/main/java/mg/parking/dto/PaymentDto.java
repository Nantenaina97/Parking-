package mg.parking.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentDto(Long id,
                         String reference,
                         Long reservationId,
                         String reservationReference,
                         String parkingName,
                         String userName,
                         String plateNumber,
                         BigDecimal amount,
                         String method,
                         String status,
                         String transactionRef,
                         String validatedBy,
                         LocalDateTime paidAt,
                         LocalDateTime createdAt) {
}
