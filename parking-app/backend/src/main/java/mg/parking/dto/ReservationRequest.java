package mg.parking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record ReservationRequest(
        @NotNull(message = "Le parking est obligatoire.")
        Long parkingId,

        @NotNull(message = "La place est obligatoire.")
        Long spotId,

        @NotBlank(message = "La plaque d'immatriculation est obligatoire.")
        @Size(max = 20, message = "La plaque est trop longue.")
        String plateNumber,

        @NotNull(message = "La date d'arrivée est obligatoire.")
        LocalDateTime startTime,

        @NotNull(message = "La date de départ est obligatoire.")
        LocalDateTime endTime,

        @Size(max = 500)
        String notes,

        Long userId
) {
}
