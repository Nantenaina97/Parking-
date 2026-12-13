package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Role;
import mg.parking.domain.User;
import mg.parking.dto.PageResponse;
import mg.parking.dto.RoleRequest;
import mg.parking.dto.UserDto;
import mg.parking.exception.BusinessException;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.UserRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final ActivityService activityService;

    public UserService(UserRepository userRepository, ActivityService activityService) {
        this.userRepository = userRepository;
        this.activityService = activityService;
    }

    @Transactional(readOnly = true)
    public PageResponse<UserDto> findAll(String search, Role role, Boolean enabled, int page, int size) {
        Page<User> result = userRepository.search(
                normalize(search), role, enabled,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), Sort.by("createdAt").descending()));
        return new PageResponse<>(
                result.getContent().stream().map(UserDto::from).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public UserDto findById(Long id) {
        return UserDto.from(require(id));
    }

    @Transactional
    public UserDto changeRole(Long id, RoleRequest request, String actor) {
        User user = require(id);
        if (user.getRole() == request.role()) {
            return UserDto.from(user);
        }
        user.setRole(request.role());
        userRepository.save(user);
        activityService.log(actor, ActivityType.UTILISATEUR, "Rôle modifié",
                "Le rôle de " + user.getEmail() + " est désormais " + request.role().name() + ".");
        return UserDto.from(user);
    }

    @Transactional
    public UserDto changeStatus(Long id, boolean enabled, String actor) {
        User user = require(id);
        if (user.getEmail().equalsIgnoreCase(actor) && !enabled) {
            throw new BusinessException("Vous ne pouvez pas désactiver votre propre compte.");
        }
        user.setEnabled(enabled);
        userRepository.save(user);
        activityService.log(actor, ActivityType.UTILISATEUR,
                enabled ? "Compte activé" : "Compte désactivé",
                "Le compte " + user.getEmail() + " a été " + (enabled ? "activé" : "désactivé") + ".");
        return UserDto.from(user);
    }

    @Transactional
    public void delete(Long id, String actor) {
        User user = require(id);
        if (user.getEmail().equalsIgnoreCase(actor)) {
            throw new BusinessException("Vous ne pouvez pas supprimer votre propre compte.");
        }
        userRepository.delete(user);
        activityService.log(actor, ActivityType.UTILISATEUR, "Compte supprimé",
                "Le compte " + user.getEmail() + " a été supprimé.");
    }

    private User require(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable (id " + id + ")."));
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
