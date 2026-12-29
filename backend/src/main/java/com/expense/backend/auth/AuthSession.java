package com.expense.backend.auth;

public record AuthSession(
        String accessToken,
        String refreshToken,
        Long userId,
        String email,
        String name,
        String role) {
}