package mg.parking.dto;

import jakarta.validation.constraints.NotNull;

public record StatusRequest(
        @NotNull(message = "Le statut est obligatoire.")
        Boolean enabled
) {
}
