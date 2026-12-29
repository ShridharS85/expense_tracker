package com.expense.backend.service;


import com.expense.backend.dto.ExpenseRequest;
import com.expense.backend.dto.ExpenseResponse;
import com.expense.backend.entity.Expense;
import com.expense.backend.entity.User;
import com.expense.backend.exception.ForbiddenOperationException;
import com.expense.backend.exception.ResourceNotFoundException;
import com.expense.backend.repository.ExpenseRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.time.Instant;
import java.util.UUID;

@Service
public class ExpenseService {

    private final ExpenseRepository expenseRepository;

    public ExpenseService(ExpenseRepository expenseRepository) {
        this.expenseRepository = expenseRepository;
    }

    public List<ExpenseResponse> getAllExpenses(User user) {
        return expenseRepository.findAllByUserIdOrderByDateDesc(user.getId())
                .stream()
                .filter(expense -> !expense.isDeleted())
                .map(this::toResponse)
                .toList();
    }

    public List<Expense> getExpensesByDateRange(User user, java.time.LocalDate start, java.time.LocalDate end) {
        return expenseRepository.findByUserIdAndDeletedFalseAndDateBetweenOrderByDateAsc(
                user.getId(), start, end);
    }

    public ExpenseResponse addExpense(ExpenseRequest request, User user) {
        Expense expense = new Expense();
        expense.setDescription(request.getDescription());
        expense.setAmount(request.getAmount());
        expense.setCategory(normalizeCategory(request.getCategory()));
        expense.setPaymentMethod(normalizeOptional(request.getPaymentMethod()));
        expense.setDate(request.getDate());
        expense.setClientId(UUID.randomUUID().toString());
        expense.setModifiedAt(Instant.now());
        expense.setUser(user);

        return toResponse(expenseRepository.save(expense));
    }

    public ExpenseResponse updateExpense(Long id, ExpenseRequest request, User user) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found"));

        if (!expense.getUser().getId().equals(user.getId())) {
            throw new ForbiddenOperationException("You can only edit your own expenses");
        }
        if (expense.isDeleted()) {
            throw new ResourceNotFoundException("Expense not found");
        }

        expense.setDescription(request.getDescription());
        expense.setAmount(request.getAmount());
        expense.setCategory(normalizeCategory(request.getCategory()));
        expense.setPaymentMethod(normalizeOptional(request.getPaymentMethod()));
        expense.setDate(request.getDate());
        expense.setModifiedAt(Instant.now());

        return toResponse(expenseRepository.save(expense));
    }

    public void deleteExpense(Long id, User user) {
        Expense expense = expenseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found"));

        if (!expense.getUser().getId().equals(user.getId())) {
            throw new ForbiddenOperationException("You can only delete your own expenses");
        }
        if (expense.isDeleted()) return;

        expense.setDeleted(true);
        expense.setModifiedAt(Instant.now());
        expenseRepository.save(expense);
    }

    // Blank/missing category defaults to OTHER; custom names stored trimmed.
    private String normalizeCategory(String category) {
        if (category == null || category.isBlank()) {
            return "OTHER";
        }
        return category.trim();
    }

    // Blank/missing optional string is stored as null.
    private String normalizeOptional(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private ExpenseResponse toResponse(Expense expense) {
        return new ExpenseResponse(
                expense.getId(),
                expense.getDescription(),
                expense.getAmount(),
                expense.getCategory(),
                expense.getPaymentMethod(),
                expense.getDate()
        );
    }
}
