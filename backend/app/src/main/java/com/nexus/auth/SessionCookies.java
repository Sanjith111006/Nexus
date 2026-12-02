package com.nexus.auth;

import com.nexus.common.config.NexusProperties;
import java.time.Duration;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/** The {@code nexus_session} cookie: HttpOnly, Secure per env, SameSite=Lax, Path=/api (API.md §3.1). */
@Component
public class SessionCookies {

    public static final String COOKIE_NAME = "nexus_session";
    private static final String PATH = "/api";

    private final boolean secure;

    public SessionCookies(NexusProperties properties) {
        this.secure = properties.security().cookieSecure();
    }

    public ResponseCookie session(String token, Duration maxAge) {
        return base(token).maxAge(maxAge).build();
    }

    public ResponseCookie cleared() {
        return base("").maxAge(Duration.ZERO).build();
    }

    private ResponseCookie.ResponseCookieBuilder base(String value) {
        return ResponseCookie.from(COOKIE_NAME, value).httpOnly(true).secure(secure).sameSite("Lax").path(PATH);
    }
}
