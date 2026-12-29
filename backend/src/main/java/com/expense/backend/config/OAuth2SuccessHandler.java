package com.expense.backend.config;

import com.expense.backend.entity.User;
import com.expense.backend.enums.Provider;
import com.expense.backend.enums.Role;
import com.expense.backend.repository.UserRepository;
import com.expense.backend.service.RefreshSessionService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;

@Component
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    @Value("${app.frontend.url}")
    private String frontendUrl;

    private final RefreshSessionService refreshSessionService;
    private final AuthCookieService authCookieService;
    private final UserRepository userRepository;

    public OAuth2SuccessHandler(
            RefreshSessionService refreshSessionService,
            AuthCookieService authCookieService,
            UserRepository userRepository) {
        this.refreshSessionService = refreshSessionService;
        this.authCookieService = authCookieService;
        this.userRepository = userRepository;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
                                        HttpServletResponse response,
                                        Authentication authentication) throws IOException, ServletException {
        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();
        String email = oAuth2User.getAttribute("email");
        String name = oAuth2User.getAttribute("name");

        User user = userRepository.findByEmail(email).orElseGet(() -> {
            User newUser = new User();
            newUser.setName(name != null ? name : email);
            newUser.setEmail(email);
            newUser.setPassword(null);
            newUser.setRole(Role.USER);
            newUser.setProvider(Provider.GOOGLE);
            return userRepository.save(newUser);
        });

        var session = refreshSessionService.issue(user);
        authCookieService.write(response, session);

        String redirectUrl = UriComponentsBuilder
                .fromUriString(frontendUrl + "/oauth2/callback")
                .queryParam("signedIn", "true")
                .build().toUriString();

        getRedirectStrategy().sendRedirect(request, response, redirectUrl);
    }
}
