package mg.parking.repository;

import mg.parking.domain.ParkingSpot;
import mg.parking.domain.SpotStatus;
import mg.parking.domain.SpotType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ParkingSpotRepository extends JpaRepository<ParkingSpot, Long> {

    List<ParkingSpot> findByParkingIdOrderByRowIndexAscColumnIndexAsc(Long parkingId);

    List<ParkingSpot> findByParkingIdAndStatusOrderByRowIndexAscColumnIndexAsc(Long parkingId, SpotStatus status);

    Optional<ParkingSpot> findByParkingIdAndCodeIgnoreCase(Long parkingId, String code);

    long countByParkingId(Long parkingId);

    long countByStatus(SpotStatus status);

    long countByParkingIdAndStatus(Long parkingId, SpotStatus status);

    long countByPlanId(Long planId);

    List<ParkingSpot> findByPlanId(Long planId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ParkingSpot s where s.id = :id")
    Optional<ParkingSpot> findByIdForUpdate(@Param("id") Long id);

    @Query("""
            select s from ParkingSpot s
            where (:parkingId is null or s.parking.id = :parkingId)
              and (:status is null or s.status = :status)
              and (:type is null or s.type = :type)
              and (:search is null or lower(s.code) like lower(concat('%', :search, '%'))
                   or lower(s.zone) like lower(concat('%', :search, '%')))
            """)
    Page<ParkingSpot> search(@Param("parkingId") Long parkingId,
                             @Param("status") SpotStatus status,
                             @Param("type") SpotType type,
                             @Param("search") String search,
                             Pageable pageable);
}
