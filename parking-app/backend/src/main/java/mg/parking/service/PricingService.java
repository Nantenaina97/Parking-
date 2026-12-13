package mg.parking.service;

import mg.parking.domain.Parking;
import mg.parking.domain.ParkingSpot;
import mg.parking.exception.BusinessException;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.LocalDateTime;

@Service
public class PricingService {

    /**
     * Tarification : facturation à l'heure commencée, plafonnée par le tarif journalier.
     * Le tarif de la place, s'il est défini, remplace celui du parking.
     */
    public BigDecimal calculate(Parking parking, ParkingSpot spot, LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null) {
            throw new BusinessException("Les dates d'arrivée et de départ sont obligatoires.");
        }
        if (!end.isAfter(start)) {
            throw new BusinessException("La date de départ doit être postérieure à la date d'arrivée.");
        }
        long minutes = Duration.between(start, end).toMinutes();
        if (minutes < 1) {
            minutes = 1;
        }

        BigDecimal hourlyRate = spot != null && spot.getHourlyRate() != null
                ? spot.getHourlyRate()
                : parking.getHourlyRate();
        if (hourlyRate == null) {
            hourlyRate = BigDecimal.ZERO;
        }

        long hours = (long) Math.ceil(minutes / 60.0);
        BigDecimal hourlyTotal = hourlyRate.multiply(BigDecimal.valueOf(hours));

        BigDecimal dailyRate = parking.getDailyRate();
        if (dailyRate != null && dailyRate.signum() > 0) {
            long days = (long) Math.ceil(minutes / 1440.0);
            BigDecimal dailyTotal = dailyRate.multiply(BigDecimal.valueOf(days));
            if (dailyTotal.compareTo(hourlyTotal) < 0) {
                hourlyTotal = dailyTotal;
            }
        }
        return hourlyTotal.setScale(2, RoundingMode.HALF_UP);
    }
}
