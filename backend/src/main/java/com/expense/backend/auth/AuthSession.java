package com.expense.backend.auth;

public record AuthSession(String accessToken, String refreshToken) {
}