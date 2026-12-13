package mg.parking.service;

import mg.parking.domain.ActivityLog;
import mg.parking.domain.ActivityType;
import mg.parking.dto.ActivityDto;
import mg.parking.repository.ActivityLogRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ActivityService {

    private final ActivityLogRepository repository;

    public ActivityService(ActivityLogRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public void log(String actor, ActivityType type, String title, String description) {
        repository.save(new ActivityLog(actor, type, title, description));
    }

    @Transactional(readOnly = true)
    public List<ActivityDto> recent() {
        return repository.findTop12ByOrderByCreatedAtDesc().stream().map(ActivityDto::from).toList();
    }
}
