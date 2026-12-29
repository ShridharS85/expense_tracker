
package com.expense.backend.service;

import com.expense.backend.dto.CustomCategoryRequest;
import com.expense.backend.dto.CustomCategoryResponse;
import com.expense.backend.entity.CustomCategory;
import com.expense.backend.entity.User;
import com.expense.backend.repository.CustomCategoryRepository;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class CustomCategoryService {

    private static final Set<String> BUILT_IN_NAMES = Set.of(
            "food", "travel", "transport", "shopping", "bills",
            "health", "entertainment", "education", "other",
            "salary", "freelance", "business", "interest",
            "rental", "investment", "refund", "gift"
    );

    private final CustomCategoryRepository repository;

    public CustomCategoryService(CustomCategoryRepository repository) {
        this.repository = repository;
    }

    public List<CustomCategoryResponse> getAll(User user) {
        return repository.findAllByUserIdOrderByTypeAscNameAsc(user.getId())
                .stream()
                .filter(category -> !category.isDeleted())
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public CustomCategoryResponse createOrGet(
            CustomCategoryRequest request, User user) {

        if (request == null || request.getName() == null
                || request.getName().isBlank()) {
            throw new IllegalArgumentException(
                    "Category name cannot be empty."
            );
        }

        String name = request.getName()
                .trim()
                .replaceAll("\\s+", " ");

        String normalizedName = name.toLowerCase(Locale.ROOT);

        if (BUILT_IN_NAMES.contains(normalizedName)) {
            throw new IllegalArgumentException(
                    "That name is already used by a built-in category."
            );
        }

        if (request.getType() == null || request.getType().isBlank()) {
            throw new IllegalArgumentException(
                    "Category type is required."
            );
        }

        String type = request.getType().trim()
                .toLowerCase(Locale.ROOT);

        // Check whether category already exists
        var existing = repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(
                user.getId(), normalizedName);

        if (existing.isPresent()) {
            CustomCategory category = existing.get();

            if (!category.getType().equalsIgnoreCase(type)) {
                throw new IllegalArgumentException(
                        "A category with this name already exists."
                );
            }

            return toResponse(category);
        }

        // Create new category
        CustomCategory category = new CustomCategory();

        category.setName(name);
        category.setNormalizedName(normalizedName);
        category.setType(type);
        category.setColor(request.getColor());
        category.setSoft(request.getSoft());
        category.setIcon(request.getIcon());
        category.setUser(user);

        try {
            return toResponse(repository.saveAndFlush(category));

        } catch (DataIntegrityViolationException error) {

            // Another request may have created the same category
            // between the initial lookup and database insertion.

            return repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(user.getId(), normalizedName)
                    .map(saved -> {

                if (!saved.getType().equalsIgnoreCase(type)) {
                    throw new IllegalArgumentException(
                            "A category with this name already exists.",
                            error
                    );
                }

                return toResponse(saved);

            }).orElseThrow(() -> error);
        }
    }

    @Transactional
    public CustomCategoryResponse update(Long id, CustomCategoryRequest request, User user) {
        CustomCategory category = repository.findByIdAndUserId(id, user.getId())
                .filter(existing -> !existing.isDeleted())
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));

        if (request == null || request.getName() == null || request.getName().isBlank()) {
            throw new IllegalArgumentException("Category name cannot be empty.");
        }
        if (request.getType() == null || request.getType().isBlank()) {
            throw new IllegalArgumentException("Category type is required.");
        }

        String name = request.getName().trim().replaceAll("\\s+", " ");
        String normalizedName = name.toLowerCase(Locale.ROOT);
        String type = request.getType().trim().toLowerCase(Locale.ROOT);

        if (BUILT_IN_NAMES.contains(normalizedName)) {
            throw new IllegalArgumentException("That name is already used by a built-in category.");
        }

        var duplicate = repository.findFirstByUserIdAndNormalizedNameAndDeletedFalse(user.getId(), normalizedName);
        if (duplicate.isPresent() && !duplicate.get().getId().equals(id)) {
            throw new IllegalArgumentException("A category with this name already exists.");
        }

        category.setName(name);
        category.setNormalizedName(normalizedName);
        category.setType(type);
        category.setColor(request.getColor());
        category.setSoft(request.getSoft());
        category.setIcon(request.getIcon());
        category.setModifiedAt(java.time.Instant.now());
        return toResponse(repository.saveAndFlush(category));
    }

    @Transactional
    public void delete(Long id, User user) {
        CustomCategory category = repository.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("Category not found."));
        if (category.isDeleted()) return;
        category.setDeleted(true);
        category.setModifiedAt(java.time.Instant.now());
        repository.save(category);
    }

    private CustomCategoryResponse toResponse(CustomCategory category) {
        return new CustomCategoryResponse(
                category.getId(),
                category.getClientId(),
                category.getName(),
                category.getType(),
                category.getColor(),
                category.getSoft(),
                category.getIcon(),
                category.getModifiedAt()
        );
    }
}
