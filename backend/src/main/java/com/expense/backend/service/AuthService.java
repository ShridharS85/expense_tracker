package com.expense.backend.service;


import com.expense.backend.auth.AuthSession;
import com.expense.backend.dto.LoginRequest;
import com.expense.backend.dto.RegisterRequest;
import com.expense.backend.entity.User;
import com.expense.backend.enums.Provider;
import com.expense.backend.enums.Role;
import com.expense.backend.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshSessionService refreshSessionService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            RefreshSessionService refreshSessionService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.refreshSessionService = refreshSessionService;
    }

    @Transactional
    public AuthSession register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new RuntimeException("Email is already registered");
        }

        User user = new User();
        user.setName(request.getName());
        user.setEmail(request.getEmail());
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.USER);
        user.setProvider(Provider.LOCAL);

        userRepository.save(user);

        return refreshSessionService.issue(user);
    }

    @Transactional
    public AuthSession login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new RuntimeException("Invalid email or password"));

        if (user.getProvider() == Provider.GOOGLE) {
            throw new RuntimeException("This account uses Google login. Please sign in with Google.");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }

        return refreshSessionService.issue(user);
    }

    @Transactional
    public AuthSession loginWithGoogle(User user) {
        return refreshSessionService.issue(user);
    }

    @Transactional
    public AuthSession refresh(String rawToken) {
        return refreshSessionService.refresh(rawToken);
    }

    @Transactional
    public void logout(String rawToken) {
        refreshSessionService.revoke(rawToken);
    }
}
