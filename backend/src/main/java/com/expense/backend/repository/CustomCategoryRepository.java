package com.expense.backend.repository;

import com.expense.backend.entity.CustomCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CustomCategoryRepository extends JpaRepository<CustomCategory, Long> {
    List<CustomCategory> findAllByUserIdOrderByTypeAscNameAsc(Long userId);

    Optional<CustomCategory> findByUserIdAndNormalizedName(Long userId, String normalizedName);

    Optional<CustomCategory> findFirstByUserIdAndNormalizedNameAndDeletedFalse(Long userId, String normalizedName);

    Optional<CustomCategory> findByIdAndUserId(Long id, Long userId);

    Optional<CustomCategory> findByUserIdAndClientId(Long userId, String clientId);
}