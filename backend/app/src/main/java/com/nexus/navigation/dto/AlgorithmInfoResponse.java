package com.nexus.navigation.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.nexus.navigation.Algorithm;

/** API.md N1 item. */
public record AlgorithmInfoResponse(String id, String name, @JsonProperty("default") boolean isDefault) {

    public static AlgorithmInfoResponse from(Algorithm algorithm) {
        return new AlgorithmInfoResponse(algorithm.name(), algorithm.displayName(), algorithm.isDefault());
    }
}
