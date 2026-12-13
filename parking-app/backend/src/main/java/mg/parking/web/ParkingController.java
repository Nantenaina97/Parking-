package mg.parking.web;

import jakarta.validation.Valid;
import mg.parking.domain.ParkingStatus;
import mg.parking.dto.MessageResponse;
import mg.parking.dto.PageResponse;
import mg.parking.dto.ParkingDto;
import mg.parking.dto.ParkingOptionDto;
import mg.parking.dto.ParkingRequest;
import mg.parking.service.ParkingService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/parkings")
public class ParkingController {

    private final ParkingService parkingService;

    public ParkingController(ParkingService parkingService) {
        this.parkingService = parkingService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<ParkingDto>> findAll(@RequestParam(required = false) String search,
                                                            @RequestParam(required = false) ParkingStatus status,
                                                            @RequestParam(defaultValue = "0") int page,
                                                            @RequestParam(defaultValue = "9") int size) {
        return ResponseEntity.ok(parkingService.findAll(search, status, page, size));
    }

    @GetMapping("/all")
    public ResponseEntity<List<ParkingDto>> all() {
        return ResponseEntity.ok(parkingService.findAllForSelect());
    }

    @GetMapping("/public")
    public ResponseEntity<List<ParkingDto>> publicList() {
        return ResponseEntity.ok(parkingService.publicList());
    }

    @GetMapping("/options")
    public ResponseEntity<List<ParkingOptionDto>> options() {
        return ResponseEntity.ok(parkingService.options());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ParkingDto> findById(@PathVariable Long id) {
        return ResponseEntity.ok(parkingService.findById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<ParkingDto> create(@Valid @RequestBody ParkingRequest request, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(parkingService.create(request, authentication.getName()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<ParkingDto> update(@PathVariable Long id,
                                             @Valid @RequestBody ParkingRequest request,
                                             Authentication authentication) {
        return ResponseEntity.ok(parkingService.update(id, request, authentication.getName()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<MessageResponse> delete(@PathVariable Long id, Authentication authentication) {
        parkingService.delete(id, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Parking supprimé."));
    }
}
