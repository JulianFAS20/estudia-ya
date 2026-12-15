package com.estudiaya.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/config")
public class ConfigController {

    private final EstudiaYaProperties props;

    public ConfigController(EstudiaYaProperties props) {
        this.props = props;
    }

    public record AppConfig(boolean aiEnabled, int reinforcementRounds) {}

    @GetMapping
    public AppConfig config() {
        return new AppConfig(props.ai().enabled(), props.reinforcementRounds());
    }
}
