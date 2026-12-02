package com.nexus.common.ratelimit;

import com.nexus.common.error.ErrorCode;
import com.nexus.common.error.ProblemResponseWriter;
import com.nexus.common.web.ClientIpResolver;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.function.Predicate;
import java.util.regex.Pattern;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Endpoint rate limits from API.md §9. Runs after authentication so admin writes can be keyed by
 * user. Login failures per account are limited separately by the auth service.
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Pattern MAP_PATH = Pattern.compile("^/api/buildings/[^/]+/map$");

    private final List<Policy> policies;
    private final ClientIpResolver clientIpResolver;
    private final ProblemResponseWriter problemResponseWriter;

    public RateLimitFilter(Clock clock, ClientIpResolver clientIpResolver, ProblemResponseWriter problemResponseWriter) {
        this.clientIpResolver = clientIpResolver;
        this.problemResponseWriter = problemResponseWriter;
        Duration minute = Duration.ofMinutes(1);
        this.policies = List.of(
                new Policy("login", request -> is(request, "POST", "/api/auth/login"),
                        new FixedWindowRateLimiter(20, Duration.ofMinutes(15), clock), false),
                new Policy("register", request -> is(request, "POST", "/api/auth/register"),
                        new FixedWindowRateLimiter(5, Duration.ofHours(1), clock), false),
                new Policy("search", request -> is(request, "GET", "/api/locations/search"),
                        new FixedWindowRateLimiter(120, minute, clock), false),
                new Policy("route", request -> is(request, "POST", "/api/navigation/route"),
                        new FixedWindowRateLimiter(30, minute, clock), false),
                new Policy("compare", request -> is(request, "POST", "/api/navigation/compare"),
                        new FixedWindowRateLimiter(10, minute, clock), false),
                new Policy("reads", request -> "GET".equals(request.getMethod())
                                && ("/api/buildings".equals(request.getRequestURI())
                                        || MAP_PATH.matcher(request.getRequestURI()).matches()),
                        new FixedWindowRateLimiter(60, minute, clock), false),
                new Policy("admin-writes", request -> !"GET".equals(request.getMethod())
                                && request.getRequestURI().startsWith("/api/admin/"),
                        new FixedWindowRateLimiter(120, minute, clock), true));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Optional<Policy> policy = policies.stream().filter(candidate -> candidate.matches().test(request)).findFirst();
        if (policy.isEmpty()) {
            chain.doFilter(request, response);
            return;
        }
        Optional<String> key = key(policy.get(), request);
        if (key.isEmpty()) {
            chain.doFilter(request, response);
            return;
        }
        RateLimitDecision decision = policy.get().limiter().tryAcquire(policy.get().name() + ":" + key.get());
        decision.writeHeaders(response);
        if (!decision.allowed()) {
            response.setHeader("Retry-After", Long.toString(decision.resetSeconds()));
            problemResponseWriter.write(request, response, ErrorCode.RATE_LIMITED,
                    "Too many requests. Please wait a moment and try again.");
            return;
        }
        chain.doFilter(request, response);
    }

    private Optional<String> key(Policy policy, HttpServletRequest request) {
        if (!policy.byUser()) {
            return Optional.of(clientIpResolver.resolve(request.getRemoteAddr(), request.getHeader("X-Forwarded-For")));
        }
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken) {
            // Unauthenticated admin calls are rejected by authorization; nothing to count.
            return Optional.empty();
        }
        return Optional.of(authentication.getName());
    }

    private static boolean is(HttpServletRequest request, String method, String path) {
        return method.equals(request.getMethod()) && path.equals(request.getRequestURI());
    }

    private record Policy(
            String name, Predicate<HttpServletRequest> matches, FixedWindowRateLimiter limiter, boolean byUser) {
    }
}
