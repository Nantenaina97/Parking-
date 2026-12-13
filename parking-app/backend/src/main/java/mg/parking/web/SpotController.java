package mg.parking.web;

import jakarta.validation.Valid;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.SpotType;
import mg.parking.dto.BulkSpotsRequest;
import mg.parking.dto.MessageResponse;
import mg.parking.dto.PageResponse;
import mg.parking.dto.SpotDto;
import mg.parking.dto.SpotRequest;
import mg.parking.service.SpotService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/spots")
public class SpotController {

    private final SpotService spotService;

    public SpotController(SpotService spotService) {
        this.spotService = spotService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<SpotDto>> findAll(@RequestParam(required = false) Long parkingId,
                                                         @RequestParam(required = false) SpotStatus status,
                                                         @RequestParam(required = false) SpotType type,
                                                         @RequestParam(required = false) String search,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "100") int size) {
        return ResponseEntity.ok(spotService.findAll(parkingId, status, type, search, page, size));
    }

    @GetMapping("/parking/{parkingId}")
    public ResponseEntity<List<SpotDto>> grid(@PathVariable Long parkingId) {
        return ResponseEntity.ok(spotService.gridByParking(parkingId));
    }

    @GetMapping("/parking/{parkingId}/free")
    public ResponseEntity<List<SpotDto>> free(@PathVariable Long parkingId) {
        return ResponseEntity.ok(spotService.freeByParking(parkingId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<SpotDto> findById(@PathVariable Long id) {
        return ResponseEntity.ok(spotService.findById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<SpotDto> create(@Valid @RequestBody SpotRequest request, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(spotService.create(request, authentication.getName()));
    }

    @PostMapping("/bulk")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<List<SpotDto>> createBulk(@Valid @RequestBody BulkSpotsRequest request,
                                                    Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(spotService.createBulk(request, authentication.getName()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<SpotDto> update(@PathVariable Long id,
                                          @Valid @RequestBody SpotRequest request,
                                          Authentication authentication) {
        return ResponseEntity.ok(spotService.update(id, request, authentication.getName()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<MessageResponse> delete(@PathVariable Long id, Authentication authentication) {
        spotService.delete(id, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Place supprimée."));
    }
}
