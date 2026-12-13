package mg.parking.service;

import mg.parking.domain.Parking;
import mg.parking.domain.ParkingSpot;
import mg.parking.exception.BusinessException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PricingServiceTest {

    private PricingService pricingService;
    private Parking parking;
    private ParkingSpot spot;

    @BeforeEach
    void setUp() {
        pricingService = new PricingService();
        parking = new Parking();
        parking.setHourlyRate(BigDecimal.valueOf(1500));
        parking.setDailyRate(BigDecimal.valueOf(12000));
        spot = new ParkingSpot();
        spot.setHourlyRate(null);
    }

    @Test
    @DisplayName("Facture une heure commencée entière")
    void chargesFullHourForPartialHour() {
        LocalDateTime start = LocalDateTime.of(2026, 1, 10, 8, 0);
        BigDecimal amount = pricingService.calculate(parking, spot, start, start.plusMinutes(30));
        assertThat(amount).isEqualByComparingTo("1500");
    }

    @Test
    @DisplayName("Facture 3 heures pleines")
    void chargesThreeHours() {
        LocalDateTime start = LocalDateTime.of(2026, 1, 10, 8, 0);
        BigDecimal amount = pricingService.calculate(parking, spot, start, start.plusHours(3));
        assertThat(amount).isEqualByComparingTo("4500");
    }

    @Test
    @DisplayName("Applique le tarif journalier plafond sur une longue durée")
    void appliesDailyCap() {
        LocalDateTime start = LocalDateTime.of(2026, 1, 10, 8, 0);
        BigDecimal amount = pricingService.calculate(parking, spot, start, start.plusHours(30));
        assertThat(amount).isEqualByComparingTo("24000");
    }

    @Test
    @DisplayName("Utilise le tarif spécifique de la place quand il existe")
    void usesSpotRateOverride() {
        spot.setHourlyRate(BigDecimal.valueOf(3000));
        LocalDateTime start = LocalDateTime.of(2026, 1, 10, 8, 0);
        BigDecimal amount = pricingService.calculate(parking, spot, start, start.plusHours(2));
        assertThat(amount).isEqualByComparingTo("6000");
    }

    @Test
    @DisplayName("Refuse une période invalide")
    void rejectsInvalidPeriod() {
        LocalDateTime start = LocalDateTime.of(2026, 1, 10, 8, 0);
        assertThatThrownBy(() -> pricingService.calculate(parking, spot, start, start.minusHours(1)))
                .isInstanceOf(BusinessException.class);
    }
}
