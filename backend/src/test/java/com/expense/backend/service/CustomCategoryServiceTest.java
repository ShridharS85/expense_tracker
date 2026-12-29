package com.expense.backend.service;

import com.expense.backend.dto.CustomCategoryRequest;
import com.expense.backend.dto.CustomCategoryResponse;
import com.expense.backend.entity.CustomCategory;
import com.expense.backend.entity.User;
import com.expense.backend.repository.CustomCategoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CustomCategoryServiceTest {

    @Mock
    private CustomCategoryRepository repository;

    @InjectMocks
    private CustomCategoryService service;

    @Test
    void createsNormalizedCategoryForAuthenticatedUser() {
        User user = new User();
        user.setId(42L);
        CustomCategoryRequest request = request("  Pets   Care ", "expense");
        when(repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(42L, "pets care")).thenReturn(Optional.empty());
        when(repository.saveAndFlush(any(CustomCategory.class))).thenAnswer(invocation -> {
            CustomCategory category = invocation.<CustomCategory>getArgument(0);
            category.setId(9L);
            return category;
        });

        CustomCategoryResponse result = service.createOrGet(request, user);

        ArgumentCaptor<CustomCategory> captor = ArgumentCaptor.forClass(CustomCategory.class);
        verify(repository).saveAndFlush(captor.capture());
        assertEquals("Pets Care", captor.getValue().getName());
        assertEquals("pets care", captor.getValue().getNormalizedName());
        assertEquals(user, captor.getValue().getUser());
        assertEquals("expense", result.getType());
        assertEquals(9L, result.getId());
    }

    @Test
    void returnsExistingCategoryForRepeatedCreate() {
        User user = new User();
        user.setId(42L);
        CustomCategory existing = new CustomCategory();
        existing.setId(9L);
        existing.setName("Pets");
        existing.setType("expense");
        when(repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(42L, "pets")).thenReturn(Optional.of(existing));

        CustomCategoryResponse result = service.createOrGet(request("pets", "expense"), user);

        assertEquals(9L, result.getId());
        assertEquals("Pets", result.getName());
        verify(repository, never()).saveAndFlush(any(CustomCategory.class));
    }

    @Test
    void treatsConcurrentCreateAsIdempotentWhenSameCategoryWasSavedFirst() {
        User user = new User();
        user.setId(42L);
        CustomCategory existing = new CustomCategory();
        existing.setId(9L);
        existing.setName("Pets");
        existing.setType("expense");
        when(repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(42L, "pets"))
                .thenReturn(Optional.empty(), Optional.of(existing));
        when(repository.saveAndFlush(any(CustomCategory.class)))
                .thenThrow(new DataIntegrityViolationException("duplicate category"));

        CustomCategoryResponse result = service.createOrGet(request("Pets", "expense"), user);

        assertEquals(9L, result.getId());
        assertEquals("Pets", result.getName());
    }

    @Test
    void rejectsBuiltInCategoryNames() {
        User user = new User();
        user.setId(42L);

        assertThrows(IllegalArgumentException.class, () -> service.createOrGet(request(" Food ", "expense"), user));
        verify(repository, never()).findFirstByUserIdAndNormalizedNameAndDeletedFalse(eq(42L), eq("food"));
    }

    @Test
    void updatesOnlyTheAuthenticatedUsersCategory() {
        User user = new User();
        user.setId(42L);
        CustomCategory existing = new CustomCategory();
        existing.setId(9L);
        existing.setName("Pets");
        existing.setNormalizedName("pets");
        existing.setType("expense");
        existing.setUser(user);
        when(repository.findByIdAndUserId(9L, 42L)).thenReturn(Optional.of(existing));
        when(repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(42L, "animals")).thenReturn(Optional.empty());
        when(repository.saveAndFlush(any(CustomCategory.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CustomCategoryResponse result = service.update(9L, request("Animals", "expense"), user);

        assertEquals("Animals", result.getName());
        assertEquals("animals", existing.getNormalizedName());
        verify(repository).saveAndFlush(existing);
    }

    @Test
    void rejectsUpdateOrDeleteOwnedByAnotherUser() {
        User user = new User();
        user.setId(42L);
        when(repository.findByIdAndUserId(9L, 42L)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class,
                () -> service.update(9L, request("Animals", "expense"), user));
        assertThrows(IllegalArgumentException.class, () -> service.delete(9L, user));
    }

    @Test
    void deletesTheAuthenticatedUsersCategory() {
        User user = new User();
        user.setId(42L);
        CustomCategory existing = new CustomCategory();
        existing.setId(9L);
        existing.setUser(user);
        when(repository.findByIdAndUserId(9L, 42L)).thenReturn(Optional.of(existing));

        service.delete(9L, user);

        assertTrue(existing.isDeleted());
        assertNotNull(existing.getModifiedAt());
        verify(repository).save(existing);
    }

    private CustomCategoryRequest request(String name, String type) {
        CustomCategoryRequest request = new CustomCategoryRequest();
        request.setName(name);
        request.setType(type);
        request.setColor("#4f46e5");
        request.setSoft("#eeecff");
        request.setIcon("tag");
        return request;
    }
}