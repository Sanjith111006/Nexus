package com.nexus.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Active-route expiry and the daily route-history retention job (ARCHITECTURE §9.5). */
@Configuration
@EnableScheduling
public class SchedulingConfiguration {
}
