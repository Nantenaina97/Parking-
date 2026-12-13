package mg.parking.dto;

import java.math.BigDecimal;

public record SpotDto(Long id,
                      String code,
                      Long parkingId,
                      String parkingName,
                      Long planId,
                      String planName,
                      String zone,
                      int rowIndex,
                      int columnIndex,
                      String type,
                      String status,
                      BigDecimal hourlyRate,
                      boolean active) {
}
