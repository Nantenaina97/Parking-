package mg.parking.service;

import mg.parking.domain.Parking;
import mg.parking.domain.ParkingPlan;
import mg.parking.domain.ParkingSpot;
import mg.parking.domain.Payment;
import mg.parking.domain.Reservation;
import mg.parking.dto.ParkingDto;
import mg.parking.dto.ParkingOptionDto;
import mg.parking.dto.PaymentDto;
import mg.parking.dto.PlanDto;
import mg.parking.dto.ReservationDto;
import mg.parking.dto.SpotDto;
import org.springframework.stereotype.Component;

@Component
public class DtoMapper {

    public SpotDto toSpotDto(ParkingSpot spot) {
        return new SpotDto(
                spot.getId(),
                spot.getCode(),
                spot.getParking() != null ? spot.getParking().getId() : null,
                spot.getParking() != null ? spot.getParking().getName() : null,
                spot.getPlan() != null ? spot.getPlan().getId() : null,
                spot.getPlan() != null ? spot.getPlan().getName() : null,
                spot.getZone(),
                spot.getRowIndex(),
                spot.getColumnIndex(),
                spot.getType().name(),
                spot.getStatus().name(),
                spot.getHourlyRate(),
                spot.isActive()
        );
    }

    public PlanDto toPlanDto(ParkingPlan plan, long spotCount) {
        return new PlanDto(
                plan.getId(),
                plan.getName(),
                plan.getDescription(),
                plan.getRows(),
                plan.getColumns(),
                plan.getZone(),
                plan.getParking() != null ? plan.getParking().getId() : null,
                plan.getParking() != null ? plan.getParking().getName() : null,
                spotCount,
                plan.isActive(),
                plan.getCreatedAt()
        );
    }

    public ParkingOptionDto toOption(Parking parking) {
        return new ParkingOptionDto(parking.getId(), parking.getName(), parking.getCity(),
                parking.getCapacity(), parking.getStatus().name());
    }

    public ParkingDto toParkingDto(Parking parking, long total, long free, long occupied, long reserved,
                                   long activeReservations, java.math.BigDecimal revenue) {
        double rate = total > 0 ? Math.round(((double) (total - free) / total) * 1000.0) / 10.0 : 0.0;
        return new ParkingDto(
                parking.getId(),
                parking.getName(),
                parking.getAddress(),
                parking.getCity(),
                parking.getCapacity(),
                parking.getDescription(),
                parking.getHourlyRate(),
                parking.getDailyRate(),
                parking.getOpeningTime(),
                parking.getClosingTime(),
                parking.getStatus().name(),
                parking.getImageUrl(),
                total,
                free,
                occupied,
                reserved,
                rate,
                activeReservations,
                revenue,
                parking.getCreatedAt()
        );
    }

    public ReservationDto toReservationDto(Reservation reservation, Payment payment) {
        return new ReservationDto(
                reservation.getId(),
                reservation.getReference(),
                reservation.getUser().getId(),
                reservation.getUser().getFullName().trim(),
                reservation.getUser().getEmail(),
                reservation.getParking().getId(),
                reservation.getParking().getName(),
                reservation.getSpot().getId(),
                reservation.getSpot().getCode(),
                reservation.getPlateNumber(),
                reservation.getStartTime(),
                reservation.getEndTime(),
                reservation.getArrivalTime(),
                reservation.getDepartureTime(),
                reservation.getStatus().name(),
                reservation.getAmount(),
                reservation.getNotes(),
                reservation.getCheckedInAt(),
                reservation.getCheckedOutAt(),
                reservation.getCreatedAt(),
                payment != null ? payment.getStatus().name() : null,
                payment != null ? payment.getMethod().name() : null
        );
    }

    public PaymentDto toPaymentDto(Payment payment) {
        Reservation reservation = payment.getReservation();
        return new PaymentDto(
                payment.getId(),
                payment.getReference(),
                reservation.getId(),
                reservation.getReference(),
                reservation.getParking().getName(),
                reservation.getUser().getFullName().trim(),
                reservation.getPlateNumber(),
                payment.getAmount(),
                payment.getMethod().name(),
                payment.getStatus().name(),
                payment.getTransactionRef(),
                payment.getValidatedBy(),
                payment.getPaidAt(),
                payment.getCreatedAt()
        );
    }
}
