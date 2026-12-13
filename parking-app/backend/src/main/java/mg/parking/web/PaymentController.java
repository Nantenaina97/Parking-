package mg.parking.web;

import jakarta.validation.Valid;
import mg.parking.domain.PaymentMethod;
import mg.parking.domain.PaymentStatus;
import mg.parking.domain.User;
import mg.parking.dto.FinanceSummaryDto;
import mg.parking.dto.PageResponse;
import mg.parking.dto.PaymentDto;
import mg.parking.dto.PaymentRequest;
import mg.parking.security.CurrentUserProvider;
import mg.parking.service.PaymentService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService paymentService;
    private final CurrentUserProvider currentUser;

    public PaymentController(PaymentService paymentService, CurrentUserProvider currentUser) {
        this.paymentService = paymentService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public ResponseEntity<PageResponse<PaymentDto>> findAll(@RequestParam(required = false) String search,
                                                            @RequestParam(required = false) PaymentStatus status,
                                                            @RequestParam(required = false) PaymentMethod method,
                                                            @RequestParam(required = false) Long parkingId,
                                                            @RequestParam(defaultValue = "0") int page,
                                                            @RequestParam(defaultValue = "10") int size,
                                                            Authentication authentication) {
        Long userId = null;
        if (!currentUser.isStaff(authentication)) {
            User user = currentUser.require(authentication);
            userId = user.getId();
        }
        return ResponseEntity.ok(paymentService.findAll(search, status, method, parkingId, userId, page, size));
    }

    @GetMapping("/summary")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<FinanceSummaryDto> summary(@RequestParam(required = false) Long parkingId) {
        return ResponseEntity.ok(paymentService.summary(parkingId));
    }

    @GetMapping("/methods")
    public ResponseEntity<List<String>> methods() {
        return ResponseEntity.ok(Arrays.stream(PaymentMethod.values()).map(Enum::name).toList());
    }

    @GetMapping("/{id}")
    public ResponseEntity<PaymentDto> findById(@PathVariable Long id, Authentication authentication) {
        User user = currentUser.require(authentication);
        return ResponseEntity.ok(paymentService.findById(id, user.getId(), currentUser.isStaff(authentication)));
    }

    @PostMapping("/reservation/{reservationId}")
    public ResponseEntity<PaymentDto> declare(@PathVariable Long reservationId,
                                              @Valid @RequestBody PaymentRequest request,
                                              Authentication authentication) {
        User user = currentUser.require(authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(paymentService.declare(
                reservationId, request, authentication.getName(), user.getId(),
                currentUser.isStaff(authentication)));
    }

    @PostMapping("/{id}/validate")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<PaymentDto> validate(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(paymentService.validate(id, authentication.getName()));
    }

    @PostMapping("/{id}/refund")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<PaymentDto> refund(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(paymentService.refund(id, authentication.getName()));
    }
}
