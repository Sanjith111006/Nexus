package com.nexus.auth;

import com.nexus.auth.dto.LoginRequest;
import com.nexus.auth.dto.RegisterRequest;
import com.nexus.auth.dto.UserResponse;
import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A1–A4. The token is only ever sent in the {@code nexus_session} cookie, never in a body. */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;
    private final JwtService jwtService;
    private final SessionCookies sessionCookies;

    public AuthController(AuthService authService, JwtService jwtService, SessionCookies sessionCookies) {
        this.authService = authService;
        this.jwtService = jwtService;
        this.sessionCookies = sessionCookies;
    }

    @PostMapping("/register")
    ResponseEntity<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthService.Session session = authService.register(request.name(), request.email(), request.password());
        return ResponseEntity.created(URI.create("/api/auth/me"))
                .header(HttpHeaders.SET_COOKIE, sessionCookies.session(session.token(), jwtService.ttl()).toString())
                .body(UserResponse.from(session.user()));
    }

    @PostMapping("/login")
    ResponseEntity<UserResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthService.Session session = authService.login(request.email(), request.password());
        return ResponseEntity.ok()
                .header(HttpHeaders.SET_COOKIE, sessionCookies.session(session.token(), jwtService.ttl()).toString())
                .body(UserResponse.from(session.user()));
    }

    /** A3: idempotent; succeeds without a session. */
    @PostMapping("/logout")
    ResponseEntity<Void> logout() {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, sessionCookies.cleared().toString()).build();
    }

    @GetMapping("/me")
    UserResponse me() {
        return UserResponse.from(authService.currentUser(CurrentUser.require()));
    }
}
