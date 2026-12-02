package com.nexus.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Reads the session JWT from the {@code nexus_session} cookie (and, in the {@code local} profile
 * only, from {@code Authorization: Bearer}). A valid token authenticates the request. An invalid
 * or expired cookie is cleared and the request continues as a guest, so public endpoints still
 * work and protected ones answer {@code 401} (API.md §3.2).
 */
public class SessionAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final SessionCookies sessionCookies;
    private final boolean bearerHeaderAllowed;

    public SessionAuthenticationFilter(JwtService jwtService, SessionCookies sessionCookies, boolean bearerHeaderAllowed) {
        this.jwtService = jwtService;
        this.sessionCookies = sessionCookies;
        this.bearerHeaderAllowed = bearerHeaderAllowed;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Optional<String> cookieToken = cookieToken(request);
        Optional<String> token = cookieToken.or(() -> bearerToken(request));
        if (token.isPresent()) {
            Optional<AuthenticatedUser> user = jwtService.verify(token.get());
            if (user.isPresent()) {
                authenticate(user.get());
            } else if (cookieToken.isPresent()) {
                response.addHeader(HttpHeaders.SET_COOKIE, sessionCookies.cleared().toString());
            }
        }
        chain.doFilter(request, response);
    }

    private void authenticate(AuthenticatedUser user) {
        var authentication = new UsernamePasswordAuthenticationToken(
                user, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name())));
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
    }

    private static Optional<String> cookieToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        for (Cookie cookie : cookies) {
            if (SessionCookies.COOKIE_NAME.equals(cookie.getName()) && !cookie.getValue().isBlank()) {
                return Optional.of(cookie.getValue());
            }
        }
        return Optional.empty();
    }

    private Optional<String> bearerToken(HttpServletRequest request) {
        if (!bearerHeaderAllowed) {
            return Optional.empty();
        }
        String header = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            return Optional.empty();
        }
        return Optional.of(header.substring(BEARER_PREFIX.length()).trim());
    }
}
