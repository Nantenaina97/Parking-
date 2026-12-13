package mg.parking.repository;

import mg.parking.domain.Parking;
import mg.parking.domain.ParkingStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ParkingRepository extends JpaRepository<Parking, Long> {

    List<Parking> findByStatusOrderByNameAsc(ParkingStatus status);

    @Query("""
            select p from Parking p
            where (:search is null or lower(p.name) like lower(concat('%', :search, '%'))
                   or lower(p.address) like lower(concat('%', :search, '%'))
                   or lower(p.city) like lower(concat('%', :search, '%')))
              and (:status is null or p.status = :status)
            """)
    Page<Parking> search(@Param("search") String search,
                         @Param("status") ParkingStatus status,
                         Pageable pageable);

    boolean existsByNameIgnoreCase(String name);
}
