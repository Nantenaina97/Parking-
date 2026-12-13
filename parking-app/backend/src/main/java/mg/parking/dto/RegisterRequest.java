package mg.parking.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Le prénom est obligatoire.")
        @Size(max = 80, message = "Le prénom est trop long.")
        String firstName,

        @NotBlank(message = "Le nom est obligatoire.")
        @Size(max = 80, message = "Le nom est trop long.")
        String lastName,

        @NotBlank(message = "L'email est obligatoire.")
        @Email(message = "L'email doit être valide.")
        String email,

        @NotBlank(message = "Le mot de passe est obligatoire.")
        @Size(min = 6, max = 72, message = "Le mot de passe doit contenir au moins 6 caractères.")
        String password,

        @Pattern(regexp = "^$|^[0-9+ ]{7,20}$", message = "Le numéro de téléphone est invalide.")
        String phone
) {
}
