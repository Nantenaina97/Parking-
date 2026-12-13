package mg.parking.repository;

import mg.parking.domain.ParkingPlan;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ParkingPlanRepository extends JpaRepository<ParkingPlan, Long> {

    List<ParkingPlan> findByParkingIdOrderByNameAsc(Long parkingId);

    long countByParkingId(Long parkingId);
}
