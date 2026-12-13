package mg.parking.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import mg.parking.domain.ParkingStatus;

import java.math.BigDecimal;
import java.time.LocalTime;

public record ParkingRequest(
        @NotBlank(message = "Le nom du parking est obligatoire.")
        @Size(max = 120)
        String name,

        @NotBlank(message = "L'adresse est obligatoire.")
        @Size(max = 200)
        String address,

        @Size(max = 80)
        String city,

        @NotNull(message = "La capacité est obligatoire.")
        @Min(value = 1, message = "La capacité doit être au moins 1.")
        Integer capacity,

        @Size(max = 1000)
        String description,

        @NotNull(message = "Le tarif horaire est obligatoire.")
        @DecimalMin(value = "0.0", message = "Le tarif horaire ne peut pas être négatif.")
        BigDecimal hourlyRate,

        @DecimalMin(value = "0.0", message = "Le tarif journalier ne peut pas être négatif.")
        BigDecimal dailyRate,

        LocalTime openingTime,

        LocalTime closingTime,

        ParkingStatus status,

        @Size(max = 500)
        String imageUrl
) {
}
