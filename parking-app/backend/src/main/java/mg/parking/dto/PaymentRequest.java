package mg.parking.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import mg.parking.domain.PaymentMethod;

public record PaymentRequest(
        @NotNull(message = "Le moyen de paiement est obligatoire.")
        PaymentMethod method,

        @Size(max = 120)
        String transactionRef,

        @Size(max = 500)
        String notes
) {
}
