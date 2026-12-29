package com.expense.backend.service;

import com.expense.backend.dto.SyncChange;
import com.expense.backend.dto.SyncRequest;
import com.expense.backend.dto.SyncResponse;
import com.expense.backend.entity.Expense;
import com.expense.backend.entity.Income;
import com.expense.backend.entity.User;
import com.expense.backend.entity.CustomCategory;
import com.expense.backend.repository.CustomCategoryRepository;
import com.expense.backend.repository.ExpenseRepository;
import com.expense.backend.repository.IncomeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.Locale;
import java.util.Set;

@Service
public class SyncService {
    private final ExpenseRepository expenseRepository;
    private final IncomeRepository incomeRepository;
    private final CustomCategoryRepository categoryRepository;

    public SyncService(
            ExpenseRepository expenseRepository,
            IncomeRepository incomeRepository,
            CustomCategoryRepository categoryRepository) {
        this.expenseRepository = expenseRepository;
        this.incomeRepository = incomeRepository;
        this.categoryRepository = categoryRepository;
    }

    @Transactional
    public SyncResponse synchronize(User user, SyncRequest request) {
        if (request != null && request.getChanges() != null) {
            for (SyncChange change : request.getChanges()) {
                applyChange(user, change);
            }
        }

        List<SyncChange> snapshot = new ArrayList<>();
        expenseRepository.findAllByUserIdOrderByDateDesc(user.getId()).stream()
                .map(this::toChange)
                .forEach(snapshot::add);
        incomeRepository.findAllByUserIdOrderByDateDesc(user.getId()).stream()
                .map(this::toChange)
                .forEach(snapshot::add);
        categoryRepository.findAllByUserIdOrderByTypeAscNameAsc(user.getId()).stream()
                .map(this::toChange)
                .forEach(snapshot::add);
        return new SyncResponse(snapshot, Instant.now());
    }

    private void applyChange(User user, SyncChange change) {
        if (change == null || change.getClientId() == null || change.getModifiedAt() == null) {
            throw new IllegalArgumentException("Each sync change requires clientId and modifiedAt.");
        }
        try {
            UUID.fromString(change.getClientId());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("Sync clientId must be a UUID.");
        }

        if ("category".equalsIgnoreCase(change.getType())) {
            applyCategory(user, change);
            return;
        }

        if (change.getDate() == null) {
            throw new IllegalArgumentException("Each sync change requires a date.");
        }

        if ("expense".equalsIgnoreCase(change.getType())) {
            Expense expense = expenseRepository.findByUserIdAndClientId(user.getId(), change.getClientId())
                    .orElseGet(Expense::new);
            if (expense.getId() == null || isNewer(change.getModifiedAt(), expense.getModifiedAt())) {
                expense.setClientId(change.getClientId());
                expense.setUser(user);
                expense.setDescription(requireText(change.getDescription(), "description"));
                expense.setAmount(requireAmount(change.getAmount()));
                expense.setCategory(change.getCategory() == null || change.getCategory().isBlank()
                        ? "OTHER" : change.getCategory().trim());
                expense.setPaymentMethod(normalize(change.getPaymentMethod()));
                expense.setDate(change.getDate());
                expense.setModifiedAt(change.getModifiedAt());
                expense.setDeleted(change.isDeleted());
                expenseRepository.save(expense);
            }
            return;
        }

        if ("income".equalsIgnoreCase(change.getType())) {
            Income income = incomeRepository.findByUserIdAndClientId(user.getId(), change.getClientId())
                    .orElseGet(Income::new);
            if (income.getId() == null || isNewer(change.getModifiedAt(), income.getModifiedAt())) {
                income.setClientId(change.getClientId());
                income.setUser(user);
                income.setDescription(requireText(change.getDescription(), "description"));
                income.setAmount(requireAmount(change.getAmount()));
                income.setCategory(normalize(change.getCategory()));
                income.setPaymentMethod(normalize(change.getPaymentMethod()));
                income.setDate(change.getDate());
                income.setModifiedAt(change.getModifiedAt());
                income.setDeleted(change.isDeleted());
                incomeRepository.save(income);
            }
            return;
        }
        throw new IllegalArgumentException("Sync change type must be expense or income.");
    }

    private void applyCategory(User user, SyncChange change) {
        String name = requireText(change.getName(), "category name").replaceAll("\\s+", " ");
        if (name.length() > 24) {
            throw new IllegalArgumentException("Category names cannot be longer than 24 characters.");
        }
        String categoryType = normalize(change.getCategoryType()).toLowerCase(Locale.ROOT);
        if (!"expense".equals(categoryType) && !"income".equals(categoryType)) {
            throw new IllegalArgumentException("Category type must be expense or income.");
        }
        String normalizedName = name.toLowerCase(Locale.ROOT);
        if (Set.of("food", "travel", "transport", "shopping", "bills", "health",
                "entertainment", "education", "other", "salary", "freelance",
                "business", "interest", "rental", "investment", "refund", "gift")
                .contains(normalizedName)) {
            throw new IllegalArgumentException("That name is already used by a built-in category.");
        }

        CustomCategory category = categoryRepository
                .findByUserIdAndClientId(user.getId(), change.getClientId())
                .orElseGet(CustomCategory::new);
        if (category.getId() == null || isNewer(change.getModifiedAt(), category.getModifiedAt())) {
            category.setClientId(change.getClientId());
            category.setUser(user);
            category.setName(name);
            category.setNormalizedName(normalizedName);
            category.setType(categoryType);
            category.setColor(requireText(change.getColor(), "category color"));
            category.setSoft(requireText(change.getSoft(), "category color background"));
            category.setIcon(requireText(change.getIcon(), "category icon"));
            category.setModifiedAt(change.getModifiedAt());
            category.setDeleted(change.isDeleted());
            categoryRepository.save(category);
        }
    }

    private boolean isNewer(Instant incoming, Instant existing) {
        return existing == null || incoming.isAfter(existing);
    }

    private String requireText(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException("Sync " + field + " is required.");
        }
        return value.trim();
    }

    private java.math.BigDecimal requireAmount(java.math.BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) {
            throw new IllegalArgumentException("Sync amount must be greater than zero.");
        }
        return amount;
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private SyncChange toChange(Expense expense) {
        SyncChange change = new SyncChange();
        change.setType("expense");
        change.setClientId(expense.getClientId());
        change.setServerId(expense.getId());
        change.setDescription(expense.getDescription());
        change.setAmount(expense.getAmount());
        change.setCategory(expense.getCategory());
        change.setPaymentMethod(expense.getPaymentMethod());
        change.setDate(expense.getDate());
        change.setModifiedAt(expense.getModifiedAt());
        change.setDeleted(expense.isDeleted());
        return change;
    }

    private SyncChange toChange(Income income) {
        SyncChange change = new SyncChange();
        change.setType("income");
        change.setClientId(income.getClientId());
        change.setServerId(income.getId());
        change.setDescription(income.getDescription());
        change.setAmount(income.getAmount());
        change.setCategory(income.getCategory());
        change.setPaymentMethod(income.getPaymentMethod());
        change.setDate(income.getDate());
        change.setModifiedAt(income.getModifiedAt());
        change.setDeleted(income.isDeleted());
        return change;
    }

    private SyncChange toChange(CustomCategory category) {
        SyncChange change = new SyncChange();
        change.setType("category");
        change.setClientId(category.getClientId());
        change.setServerId(category.getId());
        change.setName(category.getName());
        change.setCategoryType(category.getType());
        change.setColor(category.getColor());
        change.setSoft(category.getSoft());
        change.setIcon(category.getIcon());
        change.setModifiedAt(category.getModifiedAt());
        change.setDeleted(category.isDeleted());
        return change;
    }
}
