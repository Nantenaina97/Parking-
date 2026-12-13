package mg.parking.dto;

import java.time.LocalDateTime;

public record PlanDto(Long id,
                      String name,
                      String description,
                      int rows,
                      int columns,
                      String zone,
                      Long parkingId,
                      String parkingName,
                      long spotCount,
                      boolean active,
                      LocalDateTime createdAt) {
}
