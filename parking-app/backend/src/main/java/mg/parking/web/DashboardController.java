package mg.parking.web;

import mg.parking.dto.ActivityDto;
import mg.parking.dto.DashboardDto;
import mg.parking.service.ActivityService;
import mg.parking.service.DashboardService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/dashboard")
@PreAuthorize("hasAnyRole('ADMIN','GESTIONNAIRE')")
public class DashboardController {

    private final DashboardService dashboardService;
    private final ActivityService activityService;

    public DashboardController(DashboardService dashboardService, ActivityService activityService) {
        this.dashboardService = dashboardService;
        this.activityService = activityService;
    }

    @GetMapping("/stats")
    public ResponseEntity<DashboardDto> stats() {
        return ResponseEntity.ok(dashboardService.stats());
    }

    @GetMapping("/activity")
    public ResponseEntity<List<ActivityDto>> activity() {
        return ResponseEntity.ok(activityService.recent());
    }
}
