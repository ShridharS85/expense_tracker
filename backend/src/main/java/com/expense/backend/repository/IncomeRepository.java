package com.expense.backend.repository;


import com.expense.backend.entity.Income;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface IncomeRepository extends JpaRepository<Income, Long> {
    List<Income> findAllByUserIdOrderByDateDesc(Long userId);
    Optional<Income> findByUserIdAndClientId(Long userId, String clientId);

    @Query("SELECT COALESCE(SUM(i.amount), 0) FROM Income i WHERE i.user.id = :userId AND i.deleted = false")
    BigDecimal getTotalByUserId(Long userId);

    List<Income> findByUserIdAndDeletedFalseAndDateBetweenOrderByDateAsc(Long userId, LocalDate startDate, LocalDate endDate);

    List<Income> findByUserIdAndDeletedFalseAndDateBetweenAndCategoryIgnoreCaseOrderByDateAsc(Long userId, LocalDate startDate, LocalDate endDate, String category);
}
