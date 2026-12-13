package mg.parking.dto;

import jakarta.validation.constraints.NotNull;
import mg.parking.domain.Role;

public record RoleRequest(
        @NotNull(message = "Le rôle est obligatoire.")
        Role role
) {
}
