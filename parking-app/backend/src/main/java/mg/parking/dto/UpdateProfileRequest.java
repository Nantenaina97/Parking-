package mg.parking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
        @NotBlank(message = "Le prénom est obligatoire.")
        @Size(max = 80)
        String firstName,

        @NotBlank(message = "Le nom est obligatoire.")
        @Size(max = 80)
        String lastName,

        @Pattern(regexp = "^$|^[0-9+ ]{7,20}$", message = "Le numéro de téléphone est invalide.")
        String phone
) {
}
