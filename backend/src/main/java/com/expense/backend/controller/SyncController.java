package com.expense.backend.controller;

import com.expense.backend.dto.SyncRequest;
import com.expense.backend.dto.SyncResponse;
import com.expense.backend.entity.User;
import com.expense.backend.service.SyncService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/sync")
public class SyncController {
    private final SyncService syncService;

    public SyncController(SyncService syncService) {
        this.syncService = syncService;
    }

    @PostMapping
    public ResponseEntity<SyncResponse> synchronize(
            @RequestBody SyncRequest request,
            @AuthenticationPrincipal User user) {
        return ResponseEntity.ok(syncService.synchronize(user, request));
    }
}
