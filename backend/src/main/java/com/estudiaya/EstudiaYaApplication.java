package com.estudiaya;

import com.estudiaya.config.EstudiaYaProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(EstudiaYaProperties.class)
public class EstudiaYaApplication {
    public static void main(String[] args) {
        SpringApplication.run(EstudiaYaApplication.class, args);
    }
}
