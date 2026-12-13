package mg.parking.dto;

import mg.parking.domain.User;

import java.time.LocalDateTime;

public record UserDto(Long id,
                      String firstName,
                      String lastName,
                      String fullName,
                      String email,
                      String phone,
                      String role,
                      boolean enabled,
                      LocalDateTime createdAt) {

    public static UserDto from(User user) {
        return new UserDto(
                user.getId(),
                user.getFirstName(),
                user.getLastName(),
                user.getFullName().trim(),
                user.getEmail(),
                user.getPhone(),
                user.getRole().name(),
                user.isEnabled(),
                user.getCreatedAt()
        );
    }
}
