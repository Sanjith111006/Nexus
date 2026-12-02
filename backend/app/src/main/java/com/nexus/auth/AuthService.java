package com.nexus.auth;

import com.nexus.common.error.DomainException;
import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.FieldError;
import com.nexus.common.ratelimit.FixedWindowRateLimiter;
import com.nexus.common.ratelimit.RateLimitDecision;
import com.nexus.common.ratelimit.RateLimitedException;
import com.nexus.user.Role;
import com.nexus.user.User;
import com.nexus.user.UserService;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

/** Register, login and current user (A1, A2, A4). */
@Service
public class AuthService {

    static final int MAX_FAILED_LOGINS_PER_ACCOUNT = 5;
    static final Duration FAILED_LOGIN_WINDOW = Duration.ofMinutes(15);
    private static final String INVALID_CREDENTIALS = "The email or password is incorrect.";

    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final FixedWindowRateLimiter failedLogins;
    /** Compared against when the email is unknown, so both failures take similar time. */
    private final String timingEqualizerHash;

    public AuthService(UserService userService, PasswordEncoder passwordEncoder, JwtService jwtService, Clock clock) {
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.failedLogins = new FixedWindowRateLimiter(MAX_FAILED_LOGINS_PER_ACCOUNT, FAILED_LOGIN_WINDOW, clock);
        this.timingEqualizerHash = passwordEncoder.encode("nexus-timing-equalizer");
    }

    /** A1: always creates a USER and signs them in. */
    public Session register(String name, String email, String password) {
        if (userService.emailExists(email)) {
            throw emailTaken();
        }
        User user = userService.create(name, email, passwordEncoder.encode(password), Role.USER);
        return new Session(user, jwtService.issue(user.getId(), user.getRole()));
    }

    /**
     * A2: identical error for unknown email and wrong password; 5 failures per account per 15
     * minutes, then {@code 429} (ARCHITECTURE §7.4).
     */
    public Session login(String email, String password) {
        String accountKey = email.toLowerCase(Locale.ROOT);
        RateLimitDecision current = failedLogins.peek(accountKey);
        if (!current.allowed()) {
            throw new RateLimitedException("Too many failed sign-in attempts. Try again later.", current.resetSeconds());
        }
        Optional<User> user = userService.findByEmail(email);
        String hash = user.map(User::getPasswordHash).orElse(timingEqualizerHash);
        boolean matches = passwordEncoder.matches(password, hash);
        if (user.isEmpty() || !matches) {
            failedLogins.tryAcquire(accountKey);
            throw new DomainException(ErrorCode.INVALID_CREDENTIALS, INVALID_CREDENTIALS);
        }
        failedLogins.reset(accountKey);
        User signedIn = user.get();
        return new Session(signedIn, jwtService.issue(signedIn.getId(), signedIn.getRole()));
    }

    /** A4: the user behind a valid session; a deleted account counts as signed out. */
    public User currentUser(AuthenticatedUser authenticated) {
        return userService.findById(authenticated.id())
                .orElseThrow(() -> new DomainException(ErrorCode.UNAUTHENTICATED, "Authentication is required."));
    }

    private static DomainException emailTaken() {
        String message = "An account with this email already exists.";
        return new DomainException(ErrorCode.EMAIL_TAKEN, message, List.of(new FieldError("email", message)), Map.of());
    }

    /** A signed-in user and their new session token (only ever sent in the cookie). */
    public record Session(User user, String token) {
    }
}
