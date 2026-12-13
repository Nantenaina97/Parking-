package mg.parking.web;

import jakarta.validation.Valid;
import mg.parking.domain.ReservationStatus;
import mg.parking.domain.User;
import mg.parking.dto.PageResponse;
import mg.parking.dto.ReservationDto;
import mg.parking.dto.ReservationRequest;
import mg.parking.dto.SpotDto;
import mg.parking.security.CurrentUserProvider;
import mg.parking.service.PaymentService;
import mg.parking.service.ReservationService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/reservations")
public class ReservationController {

    private final ReservationService reservationService;
    private final PaymentService paymentService;
    private final CurrentUserProvider currentUser;

    public ReservationController(ReservationService reservationService,
                                 PaymentService paymentService,
                                 CurrentUserProvider currentUser) {
        this.reservationService = reservationService;
        this.paymentService = paymentService;
        this.currentUser = currentUser;
    }

    @GetMapping
    public ResponseEntity<PageResponse<ReservationDto>> findAll(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) ReservationStatus status,
            @RequestParam(required = false) Long parkingId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            Authentication authentication) {
        boolean staff = currentUser.isStaff(authentication);
        Long userId = null;
        if (!staff) {
            User user = currentUser.require(authentication);
            userId = user.getId();
        }
        return ResponseEntity.ok(reservationService.findAll(search, status, parkingId, userId, page, size));
    }

    @GetMapping("/my")
    public ResponseEntity<List<ReservationDto>> my(Authentication authentication) {
        User user = currentUser.require(authentication);
        return ResponseEntity.ok(reservationService.findByUser(user.getId()));
    }

    @GetMapping("/availability")
    public ResponseEntity<List<SpotDto>> availability(
            @RequestParam Long parkingId,
            @RequestParam @DateTimeFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss") LocalDateTime start,
            @RequestParam @DateTimeFormat(pattern = "yyyy-MM-dd'T'HH:mm:ss") LocalDateTime end) {
        return ResponseEntity.ok(reservationService.availability(parkingId, start, end));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ReservationDto> findById(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(reservationService.findById(id, authentication.getName(),
                currentUser.isStaff(authentication)));
    }

    @PostMapping
    public ResponseEntity<ReservationDto> create(@Valid @RequestBody ReservationRequest request,
                                                 Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reservationService.create(
                request, authentication.getName(), currentUser.isStaff(authentication)));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ReservationDto> update(@PathVariable Long id,
                                                 @Valid @RequestBody ReservationRequest request,
                                                 Authentication authentication) {
        return ResponseEntity.ok(reservationService.update(id, request, authentication.getName(),
                currentUser.isStaff(authentication)));
    }

    @PostMapping("/{id}/confirm")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<ReservationDto> confirm(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(reservationService.confirm(id, authentication.getName()));
    }

    @PostMapping("/{id}/check-in")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<ReservationDto> checkIn(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(reservationService.checkIn(id, authentication.getName()));
    }

    @PostMapping("/{id}/check-out")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<ReservationDto> checkOut(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(reservationService.checkOut(id, authentication.getName()));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ReservationDto> cancel(@PathVariable Long id, Authentication authentication) {
        return ResponseEntity.ok(reservationService.cancel(id, authentication.getName(),
                currentUser.isStaff(authentication)));
    }

    @GetMapping("/{id}/invoice")
    public ResponseEntity<byte[]> invoice(@PathVariable Long id, Authentication authentication) {
        User user = currentUser.require(authentication);
        boolean staff = currentUser.isStaff(authentication);
        byte[] pdf = paymentService.invoice(id, authentication.getName(), user.getId(), staff);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"facture-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }
}
