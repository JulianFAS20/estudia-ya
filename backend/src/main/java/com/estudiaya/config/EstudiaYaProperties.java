package com.estudiaya.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "estudiaya")
public record EstudiaYaProperties(
        List<String> corsOrigins,
        int reinforcementRounds,
        boolean seedEnabled,
        Ai ai) {

    public record Ai(String apiKey, String model, long maxTokens) {
        public boolean enabled() {
            return apiKey != null && !apiKey.isBlank();
        }
    }
}
