package com.estudiaya.ingest;

import com.estudiaya.config.EstudiaYaProperties;
import com.estudiaya.material.MaterialService;
import com.estudiaya.material.StudyMaterialRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.io.InputStream;

/** Carga los bancos de preguntas incluidos en resources/seed la primera vez que arranca la app. */
@Component
public class SeedLoader implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedLoader.class);

    private final StudyMaterialRepository repository;
    private final MaterialService materials;
    private final JsonMapper json;
    private final EstudiaYaProperties props;

    public SeedLoader(StudyMaterialRepository repository, MaterialService materials, JsonMapper json,
                      EstudiaYaProperties props) {
        this.repository = repository;
        this.materials = materials;
        this.json = json;
        this.props = props;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (!props.seedEnabled() || repository.count() > 0) return;
        Resource[] seeds = new PathMatchingResourcePatternResolver().getResources("classpath:seed/*.json");
        for (Resource seed : seeds) {
            try (InputStream in = seed.getInputStream()) {
                QuestionBank bank = json.readValue(in, QuestionBank.class);
                materials.importBank(bank, seed.getFilename());
                log.info("Material de ejemplo cargado: {} ({} preguntas)", bank.name(), bank.questions().size());
            }
        }
    }
}
