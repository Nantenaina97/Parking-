package mg.parking.repository;

import mg.parking.domain.Reservation;
import mg.parking.domain.ReservationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    Optional<Reservation> findByReference(String reference);

    List<Reservation> findTop10ByOrderByCreatedAtDesc();

    List<Reservation> findTop10ByUserIdOrderByCreatedAtDesc(Long userId);

    @Query("""
            select r from Reservation r
            where (:search is null or lower(r.reference) like lower(concat('%', :search, '%'))
                   or lower(r.plateNumber) like lower(concat('%', :search, '%'))
                   or lower(r.user.email) like lower(concat('%', :search, '%')))
              and (:status is null or r.status = :status)
              and (:parkingId is null or r.parking.id = :parkingId)
              and (:userId is null or r.user.id = :userId)
            """)
    Page<Reservation> search(@Param("search") String search,
                             @Param("status") ReservationStatus status,
                             @Param("parkingId") Long parkingId,
                             @Param("userId") Long userId,
                             Pageable pageable);

    @Query("""
            select count(r) > 0 from Reservation r
            where r.spot.id = :spotId
              and r.status in (mg.parking.domain.ReservationStatus.EN_ATTENTE,
                               mg.parking.domain.ReservationStatus.CONFIRMEE,
                               mg.parking.domain.ReservationStatus.EN_COURS)
              and r.startTime < :end
              and r.endTime > :start
              and (:excludeId is null or r.id <> :excludeId)
            """)
    boolean existsOverlapping(@Param("spotId") Long spotId,
                              @Param("start") LocalDateTime start,
                              @Param("end") LocalDateTime end,
                              @Param("excludeId") Long excludeId);

    @Query("""
            select count(r) from Reservation r
            where r.spot.id = :spotId
              and r.status in (mg.parking.domain.ReservationStatus.EN_ATTENTE,
                               mg.parking.domain.ReservationStatus.CONFIRMEE,
                               mg.parking.domain.ReservationStatus.EN_COURS)
              and r.startTime < :end
              and r.endTime > :start
            """)
    long countOverlapping(@Param("spotId") Long spotId,
                          @Param("start") LocalDateTime start,
                          @Param("end") LocalDateTime end);

    long countByStatus(ReservationStatus status);

    long countByCreatedAtBetween(LocalDateTime from, LocalDateTime to);

    boolean existsBySpotIdAndStatusIn(Long spotId, List<ReservationStatus> statuses);

    long countByUserId(Long userId);

    long countByParkingId(Long parkingId);

    long countByParkingIdAndStatus(Long parkingId, ReservationStatus status);

    List<Reservation> findByStatusAndStartTimeLessThanEqual(ReservationStatus status, LocalDateTime moment);

    List<Reservation> findByStatusAndEndTimeLessThanEqual(ReservationStatus status, LocalDateTime moment);

    List<Reservation> findByStatusIn(List<ReservationStatus> statuses);

    List<Reservation> findByUserIdAndStatusInOrderByStartTimeDesc(Long userId, List<ReservationStatus> statuses);

    @Query("""
            select r from Reservation r
            where r.spot.id = :spotId
              and r.status in :statuses
              and r.startTime <= :moment
              and r.endTime > :moment
            """)
    List<Reservation> findOngoingForSpot(@Param("spotId") Long spotId,
                                         @Param("statuses") List<ReservationStatus> statuses,
                                         @Param("moment") LocalDateTime moment);

    @Query("""
            select r from Reservation r
            where r.status = mg.parking.domain.ReservationStatus.TERMINEE
              and r.checkedOutAt >= :from and r.checkedOutAt < :to
            """)
    List<Reservation> findCompletedBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);
}
