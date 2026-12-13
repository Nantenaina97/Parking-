package mg.parking.web;

import jakarta.validation.Valid;
import mg.parking.dto.MessageResponse;
import mg.parking.dto.PlanDto;
import mg.parking.dto.PlanRequest;
import mg.parking.service.PlanService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/plans")
public class PlanController {

    private final PlanService planService;

    public PlanController(PlanService planService) {
        this.planService = planService;
    }

    @GetMapping
    public ResponseEntity<List<PlanDto>> findAll(@RequestParam(required = false) Long parkingId) {
        return ResponseEntity.ok(planService.findAll(parkingId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PlanDto> findById(@PathVariable Long id) {
        return ResponseEntity.ok(planService.findById(id));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<PlanDto> create(@Valid @RequestBody PlanRequest request, Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(planService.create(request, authentication.getName()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<PlanDto> update(@PathVariable Long id,
                                          @Valid @RequestBody PlanRequest request,
                                          Authentication authentication) {
        return ResponseEntity.ok(planService.update(id, request, authentication.getName()));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
    public ResponseEntity<MessageResponse> delete(@PathVariable Long id, Authentication authentication) {
        planService.delete(id, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Plan supprimé."));
    }
}
