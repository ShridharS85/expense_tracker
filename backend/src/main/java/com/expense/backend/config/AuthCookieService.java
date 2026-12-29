package com.expense.backend.config;

import com.expense.backend.auth.AuthSession;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;

@Component
public class AuthCookieService {

    public static final String ACCESS_COOKIE = "access_token";
    public static final String REFRESH_COOKIE = "refresh_token";

    private final boolean secure;
    private final String sameSite;
    private final long accessExpiration;
    private final long refreshExpiration;

    public AuthCookieService(
            @Value("${app.auth.cookie-secure:false}") boolean secure,
            @Value("${app.auth.cookie-same-site:Lax}") String sameSite,
            @Value("${app.jwt.expiration}") long accessExpiration,
            @Value("${app.jwt.refresh-expiration:604800000}") long refreshExpiration) {
        this.secure = secure;
        this.sameSite = sameSite;
        this.accessExpiration = accessExpiration;
        this.refreshExpiration = refreshExpiration;
    }

    public void write(HttpServletResponse response, AuthSession session) {
        // HttpOnly cookies keep credentials out of URLs and JavaScript-accessible storage.
        add(response, ACCESS_COOKIE, session.accessToken(), accessExpiration);
        add(response, REFRESH_COOKIE, session.refreshToken(), refreshExpiration);
    }

    public void clear(HttpServletResponse response) {
        add(response, ACCESS_COOKIE, "", 0);
        add(response, REFRESH_COOKIE, "", 0);
    }

    private void add(HttpServletResponse response, String name, String value, long maxAgeMillis) {
        ResponseCookie cookie = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(secure)
                .sameSite(sameSite)
                .path("/")
                .maxAge(Duration.ofMillis(maxAgeMillis))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
