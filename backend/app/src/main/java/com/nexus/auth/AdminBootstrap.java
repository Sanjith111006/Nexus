package com.nexus.auth;

import com.nexus.common.config.NexusProperties;
import com.nexus.user.Role;
import com.nexus.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Creates the admin (and the optional demo user) from environment variables when no account with
 * that email exists (ARCHITECTURE §5.5). Accounts are never inserted by SQL; existing accounts are
 * never changed. Emails are not logged.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger LOGGER = LoggerFactory.getLogger(AdminBootstrap.class);
    private static final int MIN_PASSWORD_LENGTH = 8;

    private final NexusProperties.BootstrapProperties bootstrap;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;

    public AdminBootstrap(NexusProperties properties, UserService userService, PasswordEncoder passwordEncoder) {
        this.bootstrap = properties.bootstrap();
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (bootstrap == null) {
            return;
        }
        ensureAccount("Administrator", bootstrap.adminEmail(), bootstrap.adminPassword(), Role.ADMIN);
        ensureAccount("Demo User", bootstrap.demoUserEmail(), bootstrap.demoUserPassword(), Role.USER);
    }

    private void ensureAccount(String name, String email, String password, Role role) {
        if (isBlank(email) || isBlank(password)) {
            return;
        }
        if (password.length() < MIN_PASSWORD_LENGTH) {
            throw new IllegalStateException("Bootstrap " + role + " password must be at least 8 characters.");
        }
        String trimmedEmail = email.trim();
        if (userService.emailExists(trimmedEmail)) {
            return;
        }
        userService.create(name, trimmedEmail, passwordEncoder.encode(password), role);
        LOGGER.info("bootstrap_account_created role={}", role);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
