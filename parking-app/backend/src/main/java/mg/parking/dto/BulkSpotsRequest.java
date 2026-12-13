package mg.parking.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import mg.parking.domain.SpotType;

public record BulkSpotsRequest(
        @NotNull(message = "Le parking est obligatoire.")
        Long parkingId,

        @NotNull
        @Min(value = 1, message = "Au moins une rangée est requise.")
        @Max(value = 50, message = "50 rangées maximum.")
        Integer rows,

        @NotNull
        @Min(value = 1, message = "Au moins une colonne est requise.")
        @Max(value = 50, message = "50 colonnes maximum.")
        Integer columns,

        @NotBlank(message = "Le préfixe est obligatoire.")
        @Size(max = 10)
        String prefix,

        @Size(max = 40)
        String zone,

        SpotType type,

        Long planId
) {
}
