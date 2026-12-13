package mg.parking.repository;

import mg.parking.domain.Payment;
import mg.parking.domain.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    Optional<Payment> findByReservationId(Long reservationId);

    Optional<Payment> findByReference(String reference);

    long countByStatus(PaymentStatus status);

    @Query("""
            select coalesce(sum(p.amount), 0) from Payment p
            where p.status = mg.parking.domain.PaymentStatus.PAYE
              and p.paidAt >= :from and p.paidAt < :to
            """)
    BigDecimal sumRevenueBetween(@Param("from") LocalDateTime from, @Param("to") LocalDateTime to);

    @Query("""
            select coalesce(sum(p.amount), 0) from Payment p
            where p.status = mg.parking.domain.PaymentStatus.PAYE
              and p.reservation.parking.id = :parkingId
            """)
    BigDecimal sumRevenueByParking(@Param("parkingId") Long parkingId);

    @Query("""
            select coalesce(sum(p.amount), 0) from Payment p
            where p.status = mg.parking.domain.PaymentStatus.PAYE
            """)
    BigDecimal sumTotalRevenue();

    @Query("""
            select p from Payment p
            where (:search is null or lower(p.reference) like lower(concat('%', :search, '%'))
                   or lower(p.reservation.reference) like lower(concat('%', :search, '%')))
              and (:status is null or p.status = :status)
              and (:method is null or p.method = :method)
              and (:parkingId is null or p.reservation.parking.id = :parkingId)
              and (:userId is null or p.reservation.user.id = :userId)
            """)
    Page<Payment> search(@Param("search") String search,
                         @Param("status") PaymentStatus status,
                         @Param("method") mg.parking.domain.PaymentMethod method,
                         @Param("parkingId") Long parkingId,
                         @Param("userId") Long userId,
                         Pageable pageable);

    List<Payment> findByStatusAndPaidAtBetween(PaymentStatus status, LocalDateTime from, LocalDateTime to);
}
