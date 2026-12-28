package com.expense.backend.controller;

import com.expense.backend.dto.CustomCategoryRequest;
import com.expense.backend.dto.CustomCategoryResponse;
import com.expense.backend.entity.User;
import com.expense.backend.service.CustomCategoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/custom-categories")
public class CustomCategoryController {

    private final CustomCategoryService service;

    public CustomCategoryController(CustomCategoryService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<CustomCategoryResponse>> getAll(@AuthenticationPrincipal User user) {
        return ResponseEntity.ok(service.getAll(user));
    }

    @PostMapping
    public ResponseEntity<CustomCategoryResponse> create(
            @Valid @RequestBody CustomCategoryRequest request,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createOrGet(request, user));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CustomCategoryResponse> update(
            @PathVariable Long id,
            @Valid @RequestBody CustomCategoryRequest request,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(service.update(id, request, user));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal User user) {
        service.delete(id, user);
        return ResponseEntity.noContent().build();
    }
}