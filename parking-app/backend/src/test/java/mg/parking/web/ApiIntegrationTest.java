package mg.parking.web;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import mg.parking.domain.Parking;
import mg.parking.domain.ParkingSpot;
import mg.parking.domain.Role;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.SpotType;
import mg.parking.domain.User;
import mg.parking.repository.ParkingRepository;
import mg.parking.repository.ParkingSpotRepository;
import mg.parking.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ParkingRepository parkingRepository;

    @Autowired
    private ParkingSpotRepository spotRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private Parking parking;
    private ParkingSpot spot;
    private Long spotId;
    private Long parkingId;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
        parkingRepository.deleteAll();

        User admin = new User();
        admin.setFirstName("Test");
        admin.setLastName("Admin");
        admin.setEmail("admin@test.mg");
        admin.setPassword(passwordEncoder.encode("Admin@123"));
        admin.setRole(Role.ADMIN);
        admin.setEnabled(true);
        userRepository.save(admin);

        parking = new Parking();
        parking.setName("Parking Test");
        parking.setAddress("Rue Test");
        parking.setCapacity(5);
        parking.setHourlyRate(BigDecimal.valueOf(1000));
        parking.setDailyRate(BigDecimal.valueOf(8000));
        parkingRepository.save(parking);
        parkingId = parking.getId();

        spot = new ParkingSpot();
        spot.setParking(parking);
        spot.setCode("T-01");
        spot.setRowIndex(0);
        spot.setColumnIndex(0);
        spot.setType(SpotType.STANDARD);
        spot.setStatus(SpotStatus.LIBRE);
        spotRepository.save(spot);
        spotId = spot.getId();
    }

    private String login(String email, String password) throws Exception {
        String response = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode node = objectMapper.readTree(response);
        return node.get("token").asText();
    }

    @Test
    @DisplayName("Inscription puis connexion d'un client")
    void registerAndLoginClient() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Jean","lastName":"Client","email":"jean@test.mg","password":"Secret123"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("CLIENT"));

        String token = login("jean@test.mg", "Secret123");
        assertThat(token).isNotBlank();

        mockMvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("jean@test.mg"));
    }

    @Test
    @DisplayName("Refuse l'inscription avec un email déjà utilisé")
    void rejectsDuplicateEmail() throws Exception {
        String body = """
                {"firstName":"Jean","lastName":"Client","email":"jean@test.mg","password":"Secret123"}
                """;
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Un client ne peut pas accéder à la liste des utilisateurs")
    void clientCannotAccessUserAdministration() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"firstName":"Jean","lastName":"Client","email":"jean@test.mg","password":"Secret123"}
                                """))
                .andExpect(status().isCreated());
        String token = login("jean@test.mg", "Secret123");

        mockMvc.perform(get("/api/users").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Empêche le double booking sur une même place et gère l'entrée/sortie")
    void preventsOverbookingAndHandlesCheckInOut() throws Exception {
        String token = login("admin@test.mg", "Admin@123");
        LocalDateTime start = LocalDateTime.now().plusHours(2).withSecond(0).withNano(0);
        LocalDateTime end = start.plusHours(3);
        String payload = objectMapper.createObjectNode()
                .put("parkingId", parkingId)
                .put("spotId", spotId)
                .put("plateNumber", "1234 TAA")
                .put("startTime", start.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME))
                .put("endTime", end.format(DateTimeFormatter.ISO_LOCAL_DATE_TIME))
                .toString();

        String first = mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amount").value(3000.0))
                .andReturn().getResponse().getContentAsString();
        long reservationId = objectMapper.readTree(first).get("id").asLong();

        mockMvc.perform(post("/api/reservations")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "Cette place est déjà réservée sur ce créneau. Choisissez un autre créneau ou une autre place."));

        mockMvc.perform(post("/api/reservations/" + reservationId + "/check-in")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("EN_COURS"));

        mockMvc.perform(post("/api/reservations/" + reservationId + "/check-out")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("TERMINEE"));

        mockMvc.perform(get("/api/reservations/" + reservationId + "/invoice")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(result -> assertThat(result.getResponse().getContentType())
                        .contains("application/pdf"));
    }

    @Test
    @DisplayName("Le tableau de bord agrège les données réelles")
    void dashboardReturnsAggregatedData() throws Exception {
        String token = login("admin@test.mg", "Admin@123");
        mockMvc.perform(get("/api/dashboard/stats").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalParkings").value(1))
                .andExpect(jsonPath("$.totalSpots").value(1))
                .andExpect(jsonPath("$.freeSpots").value(1))
                .andExpect(jsonPath("$.revenueSeries.length()").value(7));
    }
}
