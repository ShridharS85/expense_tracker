package com.expense.backend.controller;

import com.expense.backend.auth.AuthSession;
import com.expense.backend.dto.AuthResponse;
import com.expense.backend.dto.LoginRequest;
import com.expense.backend.dto.RegisterRequest;
import com.expense.backend.config.AuthCookieService;
import com.expense.backend.service.AuthService;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final AuthCookieService authCookieService;
    private final ObjectProvider<ClientRegistrationRepository> clientRegistrationRepository;

    public AuthController(
            AuthService authService,
            AuthCookieService authCookieService,
            ObjectProvider<ClientRegistrationRepository> clientRegistrationRepository) {
        this.authService = authService;
        this.authCookieService = authCookieService;
        this.clientRegistrationRepository = clientRegistrationRepository;
    }

    @GetMapping("/oauth2/status")
    public ResponseEntity<Map<String, Boolean>> getOAuth2Status() {
        return ResponseEntity.ok(Map.of(
                "googleEnabled", clientRegistrationRepository.getIfAvailable() != null));
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(
            @Valid @RequestBody RegisterRequest request, HttpServletResponse response) {
        return respond(authService.register(request), response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(
            @Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        return respond(authService.login(request), response);
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(
            @CookieValue(name = AuthCookieService.REFRESH_COOKIE, required = false) String refreshToken,
            HttpServletResponse response) {
        return respond(authService.refresh(refreshToken), response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @CookieValue(name = AuthCookieService.REFRESH_COOKIE, required = false) String refreshToken,
            HttpServletResponse response) {
        authService.logout(refreshToken);
        authCookieService.clear(response);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<AuthResponse> respond(AuthSession session, HttpServletResponse response) {
        authCookieService.write(response, session);
        return ResponseEntity.ok(new AuthResponse(
                session.accessToken(), session.userId(), session.email(), session.name(), session.role()));
    }
}