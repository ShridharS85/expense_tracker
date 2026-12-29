package com.expense.backend.service;

import com.expense.backend.auth.AuthSession;
import com.expense.backend.entity.RefreshToken;
import com.expense.backend.entity.User;
import com.expense.backend.repository.RefreshTokenRepository;
import com.expense.backend.security.JwtService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

@Service
public class RefreshSessionService {
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtService jwtService;
    private final long refreshExpiration;
    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshSessionService(
            RefreshTokenRepository refreshTokenRepository,
            JwtService jwtService,
            @Value("${app.jwt.refresh-expiration:2592000000}") long refreshExpiration) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.jwtService = jwtService;
        this.refreshExpiration = refreshExpiration;
    }

    @Transactional
    public AuthSession issue(User user) {
        byte[] random = new byte[32];
        secureRandom.nextBytes(random);
        String refreshTokenValue = Base64.getUrlEncoder().withoutPadding().encodeToString(random);

        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setTokenHash(hash(refreshTokenValue));
        refreshToken.setUser(user);
        refreshToken.setCreatedAt(Instant.now());
        refreshToken.setExpiresAt(Instant.now().plusMillis(refreshExpiration));
        refreshTokenRepository.save(refreshToken);

        return new AuthSession(
                jwtService.generateToken(user),
                refreshTokenValue,
                user.getId(),
                user.getEmail(),
                user.getName(),
                user.getRole().name());
    }

    @Transactional
    public AuthSession refresh(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh session is missing.");
        }
        String hash = hash(rawToken);
        RefreshToken stored = refreshTokenRepository.findByTokenHash(hash)
                .filter(token -> token.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED, "Refresh session expired. Please sign in again."));
        User user = stored.getUser();
        refreshTokenRepository.delete(stored);
        refreshTokenRepository.flush();
        return issue(user);
    }

    @Transactional
    public void revoke(String rawToken) {
        if (rawToken != null && !rawToken.isBlank()) {
            refreshTokenRepository.deleteByTokenHash(hash(rawToken));
        }
    }

    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (java.security.NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is unavailable.", error);
        }
    }
}
