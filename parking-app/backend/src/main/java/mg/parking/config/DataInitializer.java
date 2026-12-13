package mg.parking.config;

import mg.parking.domain.ActivityType;
import mg.parking.domain.Parking;
import mg.parking.domain.ParkingPlan;
import mg.parking.domain.ParkingSpot;
import mg.parking.domain.Payment;
import mg.parking.domain.PaymentMethod;
import mg.parking.domain.PaymentStatus;
import mg.parking.domain.Reservation;
import mg.parking.domain.ReservationStatus;
import mg.parking.domain.Role;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.SpotType;
import mg.parking.domain.User;
import mg.parking.repository.ParkingPlanRepository;
import mg.parking.repository.ParkingRepository;
import mg.parking.repository.ParkingSpotRepository;
import mg.parking.repository.PaymentRepository;
import mg.parking.repository.ReservationRepository;
import mg.parking.repository.UserRepository;
import mg.parking.service.ActivityService;
import mg.parking.service.PricingService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Random;

@Component
@ConditionalOnProperty(name = "app.seed.enabled", havingValue = "true", matchIfMissing = true)
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);
    private static final Random RANDOM = new Random(42);

    private final UserRepository userRepository;
    private final ParkingRepository parkingRepository;
    private final ParkingSpotRepository spotRepository;
    private final ParkingPlanRepository planRepository;
    private final ReservationRepository reservationRepository;
    private final PaymentRepository paymentRepository;
    private final PasswordEncoder passwordEncoder;
    private final PricingService pricingService;
    private final ActivityService activityService;

    private int reservationCounter = 1;
    private int paymentCounter = 1;

    public DataInitializer(UserRepository userRepository,
                           ParkingRepository parkingRepository,
                           ParkingSpotRepository spotRepository,
                           ParkingPlanRepository planRepository,
                           ReservationRepository reservationRepository,
                           PaymentRepository paymentRepository,
                           PasswordEncoder passwordEncoder,
                           PricingService pricingService,
                           ActivityService activityService) {
        this.userRepository = userRepository;
        this.parkingRepository = parkingRepository;
        this.spotRepository = spotRepository;
        this.planRepository = planRepository;
        this.reservationRepository = reservationRepository;
        this.paymentRepository = paymentRepository;
        this.passwordEncoder = passwordEncoder;
        this.pricingService = pricingService;
        this.activityService = activityService;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (userRepository.count() > 0) {
            log.info("Données existantes détectées : initialisation ignorée.");
            return;
        }
        log.info("Initialisation des données de démonstration Parking Management...");

        User admin = createUser("Admin", "Parking", "admin@parking.mg", "Admin@123", Role.ADMIN, "+261 34 11 111 11");
        User manager = createUser("Rado", "Rakoto", "gestionnaire@parking.mg", "Gestion@123", Role.GESTIONNAIRE, "+261 33 22 222 22");
        User client = createUser("Hery", "Rasoa", "client@parking.mg", "Client@123", Role.CLIENT, "+261 32 33 333 33");
        User client2 = createUser("Soa", "Andria", "soa@parking.mg", "Client@123", Role.CLIENT, "+261 34 44 444 44");
        createUser("Fara", "Rabe", "fara@parking.mg", "Client@123", Role.CLIENT, "+261 34 55 555 55");

        Parking analakely = createParking("Parking Analakely",
                "Rue de l'Indépendance, Analakely", "Antananarivo",
                "Parking couvert au cœur du centre-ville, sécurisé 24/7 avec accès badge.",
                1500, 12000, LocalTime.of(6, 0), LocalTime.of(22, 0), 4, 6);
        Parking ivato = createParking("Parking Aéroport Ivato",
                "Route de l'Aéroport, Ivato", "Antananarivo",
                "Stationnement longue durée à proximité immédiate du terminal international.",
                2500, 20000, LocalTime.of(0, 0), LocalTime.of(0, 0), 5, 6);
        Parking ankorondrano = createParking("Parking Ankorondrano",
                "Avenue de l'Indépendance, Ankorondrano", "Antananarivo",
                "Parking moderne du quartier d'affaires, places VIP et bornes électriques.",
                2000, 16000, LocalTime.of(6, 30), LocalTime.of(23, 30), 4, 5);

        seedHistory(analakely, ivato, ankorondrano, client, client2, admin);

        activityService.log("admin@parking.mg", ActivityType.SYSTEME, "Application initialisée",
                "Les données de démonstration ont été générées avec succès.");
        log.info("Initialisation terminée : {} parkings, {} places, {} réservations.",
                parkingRepository.count(), spotRepository.count(), reservationRepository.count());
        log.info("Comptes de démonstration -> admin@parking.mg / Admin@123, gestionnaire@parking.mg / Gestion@123, client@parking.mg / Client@123");
    }

    private User createUser(String firstName, String lastName, String email, String password,
                            Role role, String phone) {
        User user = new User();
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setPhone(phone);
        user.setRole(role);
        user.setEnabled(true);
        return userRepository.save(user);
    }

    private Parking createParking(String name, String address, String city, String description,
                                  int hourlyRate, int dailyRate, LocalTime open, LocalTime close,
                                  int rows, int columns) {
        Parking parking = new Parking();
        parking.setName(name);
        parking.setAddress(address);
        parking.setCity(city);
        parking.setDescription(description);
        parking.setCapacity(rows * columns);
        parking.setHourlyRate(BigDecimal.valueOf(hourlyRate));
        parking.setDailyRate(BigDecimal.valueOf(dailyRate));
        parking.setOpeningTime(open);
        parking.setClosingTime(close);
        parkingRepository.save(parking);

        ParkingPlan plan = new ParkingPlan();
        plan.setName("Plan principal — " + name.replace("Parking ", ""));
        plan.setDescription("Disposition des places sur " + rows + " rangées et " + columns + " colonnes.");
        plan.setRows(rows);
        plan.setColumns(columns);
        plan.setZone("Zone A");
        plan.setParking(parking);
        planRepository.save(plan);

        List<ParkingSpot> spots = new ArrayList<>();
        int index = 1;
        for (int row = 0; row < rows; row++) {
            for (int column = 0; column < columns; column++) {
                ParkingSpot spot = new ParkingSpot();
                spot.setParking(parking);
                spot.setPlan(plan);
                spot.setCode(String.format("A-%02d", index++));
                spot.setZone("Zone A");
                spot.setRowIndex(row);
                spot.setColumnIndex(column);
                spot.setType(resolveType(index));
                spot.setStatus(SpotStatus.LIBRE);
                spots.add(spot);
            }
        }
        spotRepository.saveAll(spots);
        return parking;
    }

    private SpotType resolveType(int index) {
        if (index % 9 == 0) {
            return SpotType.VIP;
        }
        if (index % 13 == 0) {
            return SpotType.ELECTRIQUE;
        }
        if (index % 17 == 0) {
            return SpotType.HANDICAP;
        }
        return SpotType.STANDARD;
    }

    private void seedHistory(Parking analakely, Parking ivato, Parking ankorondrano,
                             User client, User client2, User admin) {
        List<Parking> parkings = List.of(analakely, ivato, ankorondrano);
        LocalDateTime now = LocalDateTime.now();

        // Historique de 14 jours de réservations terminées et payées.
        for (int day = 13; day >= 0; day--) {
            int bookings = 2 + RANDOM.nextInt(3);
            for (int i = 0; i < bookings; i++) {
                Parking parking = parkings.get(RANDOM.nextInt(parkings.size()));
                List<ParkingSpot> spots = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(parking.getId());
                ParkingSpot spot = spots.get(RANDOM.nextInt(spots.size()));
                User owner = RANDOM.nextBoolean() ? client : client2;
                int hour = 8 + RANDOM.nextInt(9);
                LocalDateTime start = now.minusDays(day).withHour(hour).withMinute(0).withSecond(0).withNano(0);
                LocalDateTime end = start.plusHours(1 + RANDOM.nextInt(4));
                reservationCounter++;
                Reservation reservation = buildReservation(parking, spot, owner,
                        String.format("%04d TA%s", 1000 + RANDOM.nextInt(8999), (char) ('A' + RANDOM.nextInt(26))),
                        start, end, ReservationStatus.TERMINEE);
                reservation.setCheckedInAt(start);
                reservation.setCheckedOutAt(end);
                reservationRepository.save(reservation);
                Payment payment = buildPayment(reservation, PaymentStatus.PAYE, randomMethod(), end);
                paymentRepository.save(payment);
            }
        }

        // Véhicules actuellement stationnés (places occupées).
        ParkingSpot occupied1 = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(analakely.getId()).get(2);
        ParkingSpot occupied2 = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(ivato.getId()).get(5);
        ParkingSpot occupied3 = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(ankorondrano.getId()).get(8);

        Reservation running1 = buildReservation(analakely, occupied1, client, "4521 TAA",
                now.minusHours(2), now.plusHours(2), ReservationStatus.EN_COURS);
        running1.setCheckedInAt(now.minusHours(2));
        finishReservation(running1, occupied1, SpotStatus.OCCUPEE);

        Reservation running2 = buildReservation(ivato, occupied2, client2, "8830 TBB",
                now.minusHours(5), now.plusHours(20), ReservationStatus.EN_COURS);
        running2.setCheckedInAt(now.minusHours(5));
        finishReservation(running2, occupied2, SpotStatus.OCCUPEE);

        Reservation running3 = buildReservation(ankorondrano, occupied3, client, "1290 TAC",
                now.minusMinutes(45), now.plusHours(3), ReservationStatus.EN_COURS);
        running3.setCheckedInAt(now.minusMinutes(45));
        finishReservation(running3, occupied3, SpotStatus.OCCUPEE);

        // Réservations à venir confirmées (places réservées).
        ParkingSpot reserved1 = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(analakely.getId()).get(10);
        ParkingSpot reserved2 = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(ivato.getId()).get(12);
        Reservation future1 = buildReservation(analakely, reserved1, client2, "7712 TAD",
                now.plusHours(2), now.plusHours(6), ReservationStatus.CONFIRMEE);
        finishReservation(future1, reserved1, SpotStatus.RESERVEE);

        Reservation future2 = buildReservation(ivato, reserved2, client, "3094 TAE",
                now.plusHours(1), now.plusHours(9), ReservationStatus.CONFIRMEE);
        finishReservation(future2, reserved2, SpotStatus.RESERVEE);

        // Demandes en attente de confirmation.
        ParkingSpot pendingSpot = spotRepository.findByParkingIdOrderByRowIndexAscColumnIndexAsc(ankorondrano.getId()).get(14);
        buildReservation(ankorondrano, pendingSpot, client2, "5560 TAF",
                now.plusDays(1).withHour(9), now.plusDays(1).withHour(13), ReservationStatus.EN_ATTENTE);

        activityService.log("gestionnaire@parking.mg", ActivityType.RESERVATION,
                "Réservations du jour", "3 véhicules sont actuellement stationnés.");
        activityService.log("admin@parking.mg", ActivityType.PARKING,
                "Parkings opérationnels", "3 parkings sont actifs et disponibles à la réservation.");
    }

    private Reservation buildReservation(Parking parking, ParkingSpot spot, User user, String plate,
                                         LocalDateTime start, LocalDateTime end, ReservationStatus status) {
        Reservation reservation = new Reservation();
        reservation.setReference("RES-DEMO-" + String.format("%04d", reservationCounter++));
        reservation.setUser(user);
        reservation.setParking(parking);
        reservation.setSpot(spot);
        reservation.setPlateNumber(plate);
        reservation.setStartTime(start);
        reservation.setEndTime(end);
        reservation.setArrivalTime(start);
        reservation.setDepartureTime(end);
        reservation.setStatus(status);
        reservation.setAmount(pricingService.calculate(parking, spot, start, end));
        return reservationRepository.save(reservation);
    }

    private void finishReservation(Reservation reservation, ParkingSpot spot, SpotStatus status) {
        reservationRepository.save(reservation);
        spot.setStatus(status);
        spotRepository.save(spot);
        Payment payment = buildPayment(reservation, PaymentStatus.EN_ATTENTE, PaymentMethod.ESPECES, null);
        paymentRepository.save(payment);
    }

    private Payment buildPayment(Reservation reservation, PaymentStatus status, PaymentMethod method,
                                 LocalDateTime paidAt) {
        Payment payment = new Payment();
        payment.setReference("PAY-DEMO-" + String.format("%04d", paymentCounter++));
        payment.setReservation(reservation);
        payment.setAmount(reservation.getAmount());
        payment.setMethod(method);
        payment.setStatus(status);
        payment.setPaidAt(paidAt);
        if (status == PaymentStatus.PAYE) {
            payment.setValidatedBy("gestionnaire@parking.mg");
        }
        return payment;
    }

    private PaymentMethod randomMethod() {
        PaymentMethod[] methods = {PaymentMethod.ESPECES, PaymentMethod.MOBILE_MONEY,
                PaymentMethod.CARTE_BANCAIRE, PaymentMethod.ESPECES};
        return methods[RANDOM.nextInt(methods.length)];
    }
}
