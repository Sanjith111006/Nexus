package com.nexus.common.config;

import java.util.Arrays;
import java.util.Base64;
import java.util.Set;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/** Enforces deployment-sensitive configuration that Bean Validation cannot express. */
@Component
class StartupConfigurationValidator implements InitializingBean {

    private static final Set<String> SUPPORTED_PROFILES = Set.of("local", "prod");
    private static final int MINIMUM_JWT_SECRET_BYTES = 32;

    private final Environment environment;
    private final NexusProperties properties;

    StartupConfigurationValidator(Environment environment, NexusProperties properties) {
        this.environment = environment;
        this.properties = properties;
    }

    @Override
    public void afterPropertiesSet() {
        validateActiveProfile();
        validateJwtSecret();
        validateCookieSecurity();
    }

    private void validateActiveProfile() {
        String[] activeProfiles = environment.getActiveProfiles();
        if (activeProfiles.length != 1 || !SUPPORTED_PROFILES.contains(activeProfiles[0])) {
            throw new IllegalStateException(
                    "SPRING_PROFILES_ACTIVE must specify exactly one supported profile: local or prod.");
        }
    }

    private void validateJwtSecret() {
        byte[] decodedSecret;
        try {
            decodedSecret = Base64.getDecoder().decode(properties.security().jwtSecret());
        } catch (IllegalArgumentException exception) {
            throw new IllegalStateException("NEXUS_JWT_SECRET must be base64 encoded.", exception);
        }

        if (decodedSecret.length < MINIMUM_JWT_SECRET_BYTES) {
            throw new IllegalStateException("NEXUS_JWT_SECRET must decode to at least 32 bytes.");
        }
    }

    private void validateCookieSecurity() {
        boolean production = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (production && !properties.security().cookieSecure()) {
            throw new IllegalStateException("NEXUS_COOKIE_SECURE must be true when SPRING_PROFILES_ACTIVE=prod.");
        }
    }
}
