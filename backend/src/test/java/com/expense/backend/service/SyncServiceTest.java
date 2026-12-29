package com.expense.backend.service;

import com.expense.backend.dto.SyncChange;
import com.expense.backend.dto.SyncRequest;
import com.expense.backend.entity.Expense;
import com.expense.backend.entity.CustomCategory;
import com.expense.backend.entity.User;
import com.expense.backend.repository.ExpenseRepository;
import com.expense.backend.repository.IncomeRepository;
import com.expense.backend.repository.CustomCategoryRepository;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class SyncServiceTest {
    private final ExpenseRepository expenses = mock(ExpenseRepository.class);
    private final IncomeRepository incomes = mock(IncomeRepository.class);
    private final CustomCategoryRepository categories = mock(CustomCategoryRepository.class);
    private final SyncService service = new SyncService(expenses, incomes, categories);

    @Test
    void duplicateUploadDoesNotCreateSecondServerRecord() {
        User user = new User();
        user.setId(7L);
        Expense existing = new Expense();
        existing.setId(8L);
        existing.setClientId("b9e8f01f-4931-4ad8-b18e-32390c4c6a9c");
        existing.setModifiedAt(Instant.parse("2026-12-01T10:00:00Z"));
        when(expenses.findByUserIdAndClientId(user.getId(), existing.getClientId()))
                .thenReturn(Optional.of(existing));
        when(expenses.findAllByUserIdOrderByDateDesc(user.getId())).thenReturn(List.of(existing));
        when(incomes.findAllByUserIdOrderByDateDesc(user.getId())).thenReturn(List.of());
        when(categories.findAllByUserIdOrderByTypeAscNameAsc(user.getId())).thenReturn(List.of());

        service.synchronize(user, request(existing.getClientId(), Instant.parse("2026-12-01T10:00:00Z")));

        verify(expenses, never()).save(any());
    }

    @Test
    void newerOfflineRevisionReplacesOlderServerRecord() {
        User user = new User();
        user.setId(7L);
        Expense existing = new Expense();
        existing.setId(8L);
        existing.setClientId("b9e8f01f-4931-4ad8-b18e-32390c4c6a9c");
        existing.setModifiedAt(Instant.parse("2026-12-01T10:00:00Z"));
        when(expenses.findByUserIdAndClientId(user.getId(), existing.getClientId()))
                .thenReturn(Optional.of(existing));
        when(expenses.save(any())).thenAnswer(call -> call.getArgument(0));
        when(expenses.findAllByUserIdOrderByDateDesc(user.getId())).thenReturn(List.of(existing));
        when(incomes.findAllByUserIdOrderByDateDesc(user.getId())).thenReturn(List.of());
        when(categories.findAllByUserIdOrderByTypeAscNameAsc(user.getId())).thenReturn(List.of());

        service.synchronize(user, request(existing.getClientId(), Instant.parse("2026-12-02T10:00:00Z")));

        assertEquals("Offline update", existing.getDescription());
        verify(expenses).save(existing);
    }

    @Test
    void categoryChangeIsCreatedAndIncludedInSyncSnapshot() {
        User user = new User();
        user.setId(7L);
        String clientId = "e86c0c9a-744b-499e-9f35-74cc1849d87c";
        when(categories.findByUserIdAndClientId(user.getId(), clientId)).thenReturn(Optional.empty());
        when(categories.save(any())).thenAnswer(call -> {
            CustomCategory category = call.getArgument(0);
            category.setId(21L);
            return category;
        });
        when(expenses.findAllByUserIdOrderByDateDesc(user.getId())).thenReturn(List.of());
        when(incomes.findAllByUserIdOrderByDateDesc(user.getId())).thenReturn(List.of());
        when(categories.findAllByUserIdOrderByTypeAscNameAsc(user.getId())).thenAnswer(call -> {
            CustomCategory category = new CustomCategory();
            category.setId(21L);
            category.setClientId(clientId);
            category.setName("Pets");
            category.setType("expense");
            category.setColor("#149a52");
            category.setSoft("#e4f6ec");
            category.setIcon("paw");
            category.setModifiedAt(Instant.parse("2026-12-02T10:00:00Z"));
            return List.of(category);
        });

        SyncChange change = new SyncChange();
        change.setType("category");
        change.setClientId(clientId);
        change.setName("Pets");
        change.setCategoryType("expense");
        change.setColor("#149a52");
        change.setSoft("#e4f6ec");
        change.setIcon("paw");
        change.setModifiedAt(Instant.parse("2026-12-02T10:00:00Z"));
        SyncRequest request = new SyncRequest();
        request.setChanges(List.of(change));

        var response = service.synchronize(user, request);

        verify(categories).save(any(CustomCategory.class));
        assertEquals(1, response.changes().size());
        assertEquals("category", response.changes().get(0).getType());
        assertEquals(clientId, response.changes().get(0).getClientId());
    }

    private SyncRequest request(String clientId, Instant modifiedAt) {
        SyncChange change = new SyncChange();
        change.setType("expense");
        change.setClientId(clientId);
        change.setDescription("Offline update");
        change.setAmount(new BigDecimal("12.50"));
        change.setCategory("FOOD");
        change.setDate(LocalDate.of(2026, 12, 2));
        change.setModifiedAt(modifiedAt);
        SyncRequest request = new SyncRequest();
        request.setChanges(List.of(change));
        return request;
    }
}
