package com.expense.backend.service;


import com.expense.backend.dto.IncomeRequest;
import com.expense.backend.dto.IncomeResponse;
import com.expense.backend.entity.Income;
import com.expense.backend.entity.User;
import com.expense.backend.exception.ForbiddenOperationException;
import com.expense.backend.exception.ResourceNotFoundException;
import com.expense.backend.repository.IncomeRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.time.Instant;
import java.util.UUID;

@Service
public class IncomeService {

    private final IncomeRepository incomeRepository;

    public IncomeService(IncomeRepository incomeRepository) {
        this.incomeRepository = incomeRepository;
    }

    public List<IncomeResponse> getAllIncome(User user) {
        return incomeRepository.findAllByUserIdOrderByDateDesc(user.getId())
                .stream()
                .filter(income -> !income.isDeleted())
                .map(this::toResponse)
                .toList();
    }

    public IncomeResponse addIncome(IncomeRequest request, User user) {
        Income income = new Income();
        income.setDescription(request.getDescription());
        income.setAmount(request.getAmount());
        income.setCategory(normalizeOptional(request.getCategory()));
        income.setPaymentMethod(normalizeOptional(request.getPaymentMethod()));
        income.setDate(request.getDate());
        income.setClientId(UUID.randomUUID().toString());
        income.setModifiedAt(Instant.now());
        income.setUser(user);

        return toResponse(incomeRepository.save(income));
    }

    public IncomeResponse updateIncome(Long id, IncomeRequest request, User user) {
        Income income = incomeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Income not found"));

        if (!income.getUser().getId().equals(user.getId())) {
            throw new ForbiddenOperationException("You can only edit your own income");
        }
        if (income.isDeleted()) {
            throw new ResourceNotFoundException("Income not found");
        }

        income.setDescription(request.getDescription());
        income.setAmount(request.getAmount());
        income.setCategory(normalizeOptional(request.getCategory()));
        income.setPaymentMethod(normalizeOptional(request.getPaymentMethod()));
        income.setDate(request.getDate());
        income.setModifiedAt(Instant.now());

        return toResponse(incomeRepository.save(income));
    }

    public void deleteIncome(Long id, User user) {
        Income income = incomeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Income not found"));

        if (!income.getUser().getId().equals(user.getId())) {
            throw new ForbiddenOperationException("You can only delete your own income");
        }
        if (income.isDeleted()) return;

        income.setDeleted(true);
        income.setModifiedAt(Instant.now());
        incomeRepository.save(income);
    }

    // Blank/missing optional string is stored as null.
    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private IncomeResponse toResponse(Income income) {
        return new IncomeResponse(
                income.getId(),
                income.getDescription(),
                income.getAmount(),
                income.getCategory(),
                income.getPaymentMethod(),
                income.getDate()
        );
    }
}
