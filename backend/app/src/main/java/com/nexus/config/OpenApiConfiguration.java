package com.nexus.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Base metadata for the generated OpenAPI contract. */
@Configuration
public class OpenApiConfiguration {

    @Bean
    OpenAPI nexusOpenApi() {
        return new OpenAPI().info(new Info().title("NEXUS API").version("v1"));
    }
}
