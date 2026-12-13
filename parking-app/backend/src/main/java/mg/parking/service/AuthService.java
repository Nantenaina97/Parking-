package mg.parking.service;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Role;
import mg.parking.domain.User;
import mg.parking.dto.AuthResponse;
import mg.parking.dto.ChangePasswordRequest;
import mg.parking.dto.LoginRequest;
import mg.parking.dto.RegisterRequest;
import mg.parking.dto.UpdateProfileRequest;
import mg.parking.dto.UserDto;
import mg.parking.exception.BusinessException;
import mg.parking.exception.ResourceNotFoundException;
import mg.parking.repository.UserRepository;
import mg.parking.security.JwtService;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final ActivityService activityService;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager,
                       JwtService jwtService,
                       ActivityService activityService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.activityService = activityService;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new BusinessException("Un compte existe déjà avec cet email.");
        }
        User user = new User();
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setPhone(request.phone());
        user.setRole(Role.CLIENT);
        user.setEnabled(true);
        userRepository.save(user);

        activityService.log(email, ActivityType.UTILISATEUR, "Nouvelle inscription",
                "Le compte client " + user.getFullName().trim() + " a été créé.");

        return AuthResponse.of(jwtService.generateToken(user), jwtService.getExpirationMs(), UserDto.from(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        var authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(request.email().trim().toLowerCase(), request.password()));
        User user = userRepository.findByEmailIgnoreCase(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable."));
        return AuthResponse.of(jwtService.generateToken(user), jwtService.getExpirationMs(), UserDto.from(user));
    }

    @Transactional(readOnly = true)
    public UserDto currentUser(String email) {
        return UserDto.from(requireUser(email));
    }

    @Transactional
    public UserDto updateProfile(String email, UpdateProfileRequest request) {
        User user = requireUser(email);
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setPhone(request.phone());
        userRepository.save(user);
        return UserDto.from(user);
    }

    @Transactional
    public void changePassword(String email, ChangePasswordRequest request) {
        User user = requireUser(email);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new BusinessException("Le mot de passe actuel est incorrect.");
        }
        if (passwordEncoder.matches(request.newPassword(), user.getPassword())) {
            throw new BusinessException("Le nouveau mot de passe doit être différent de l'ancien.");
        }
        user.setPassword(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
        activityService.log(email, ActivityType.UTILISATEUR, "Mot de passe modifié",
                "L'utilisateur a modifié son mot de passe.");
    }

    private User requireUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable."));
    }
}
