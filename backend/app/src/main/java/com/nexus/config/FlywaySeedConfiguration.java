package com.nexus.config;

import com.nexus.common.config.NexusProperties;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.flywaydb.core.api.Location;
import org.springframework.boot.autoconfigure.flyway.FlywayConfigurationCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Adds the sample-building seed to Flyway's locations only when {@code NEXUS_SEED_SAMPLE_DATA=true}
 * (ARCHITECTURE §5.5, DATABASE.md §10.4). The seed is a repeatable migration that runs after all
 * versioned ones.
 */
@Configuration
public class FlywaySeedConfiguration {

    static final String SEED_LOCATION = "classpath:db/seed";

    @Bean
    FlywayConfigurationCustomizer sampleDataSeedLocation(NexusProperties properties) {
        return configuration -> {
            if (properties.seed() == null || !properties.seed().sampleData()) {
                return;
            }
            List<Location> locations = new ArrayList<>(Arrays.asList(configuration.getLocations()));
            locations.add(new Location(SEED_LOCATION));
            configuration.locations(locations.toArray(Location[]::new));
        };
    }
}
