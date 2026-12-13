package mg.parking.web;

import jakarta.validation.Valid;
import mg.parking.domain.Role;
import mg.parking.dto.MessageResponse;
import mg.parking.dto.PageResponse;
import mg.parking.dto.RoleRequest;
import mg.parking.dto.StatusRequest;
import mg.parking.dto.UserDto;
import mg.parking.service.UserService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users")
@PreAuthorize("hasRole('ADMIN')")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public ResponseEntity<PageResponse<UserDto>> findAll(@RequestParam(required = false) String search,
                                                         @RequestParam(required = false) Role role,
                                                         @RequestParam(required = false) Boolean enabled,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(userService.findAll(search, role, enabled, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<UserDto> findById(@PathVariable Long id) {
        return ResponseEntity.ok(userService.findById(id));
    }

    @PatchMapping("/{id}/role")
    public ResponseEntity<UserDto> changeRole(@PathVariable Long id,
                                              @Valid @RequestBody RoleRequest request,
                                              Authentication authentication) {
        return ResponseEntity.ok(userService.changeRole(id, request, authentication.getName()));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<UserDto> changeStatus(@PathVariable Long id,
                                                @Valid @RequestBody StatusRequest request,
                                                Authentication authentication) {
        return ResponseEntity.ok(userService.changeStatus(id, request.enabled(), authentication.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<MessageResponse> delete(@PathVariable Long id, Authentication authentication) {
        userService.delete(id, authentication.getName());
        return ResponseEntity.ok(new MessageResponse("Utilisateur supprimé."));
    }
}
