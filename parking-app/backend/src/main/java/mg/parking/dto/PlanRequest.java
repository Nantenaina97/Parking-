package mg.parking.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record PlanRequest(
        @NotBlank(message = "Le nom du plan est obligatoire.")
        @Size(max = 120)
        String name,

        @Size(max = 500)
        String description,

        @NotNull(message = "Le nombre de rangées est obligatoire.")
        @Min(value = 1, message = "Au moins une rangée est requise.")
        @Max(value = 50)
        Integer rows,

        @NotNull(message = "Le nombre de colonnes est obligatoire.")
        @Min(value = 1, message = "Au moins une colonne est requise.")
        @Max(value = 50)
        Integer columns,

        @Size(max = 60)
        String zone,

        Long parkingId,

        Boolean active
) {
}
