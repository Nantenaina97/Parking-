package mg.parking.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.SpotType;

import java.math.BigDecimal;

public record SpotRequest(
        @NotBlank(message = "Le numéro de place est obligatoire.")
        @Size(max = 20)
        String code,

        @NotNull(message = "Le parking est obligatoire.")
        Long parkingId,

        Long planId,

        @Size(max = 40)
        String zone,

        @NotNull
        @Min(value = 0, message = "La rangée doit être positive.")
        Integer rowIndex,

        @NotNull
        @Min(value = 0, message = "La colonne doit être positive.")
        Integer columnIndex,

        SpotType type,

        @DecimalMin(value = "0.0", message = "Le tarif ne peut pas être négatif.")
        BigDecimal hourlyRate,

        SpotStatus status,

        Boolean active
) {
}
