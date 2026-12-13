package mg.parking.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "L'email est obligatoire.")
        @Email(message = "L'email doit être valide.")
        String email,

        @NotBlank(message = "Le mot de passe est obligatoire.")
        String password
) {
}
