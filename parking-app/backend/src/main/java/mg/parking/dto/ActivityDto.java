package mg.parking.dto;

import mg.parking.domain.ActivityLog;

import java.time.LocalDateTime;

public record ActivityDto(Long id,
                          String actor,
                          String type,
                          String title,
                          String description,
                          LocalDateTime createdAt) {

    public static ActivityDto from(ActivityLog log) {
        return new ActivityDto(log.getId(), log.getActor(), log.getType().name(),
                log.getTitle(), log.getDescription(), log.getCreatedAt());
    }
}
