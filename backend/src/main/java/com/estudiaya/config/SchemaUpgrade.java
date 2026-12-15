package com.estudiaya.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Ajustes de esquema que {@code ddl-auto: update} no aplica a bases ya creadas.
 * Versiones anteriores guardaban el modo de sesión como ENUM de H2 (solo REINFORCEMENT y EXAM);
 * se convierte a VARCHAR para admitir nuevos modos sin perder el progreso existente.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SchemaUpgrade implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaUpgrade.class);

    private final JdbcTemplate jdbc;

    public SchemaUpgrade(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        String type = jdbc.query("""
                SELECT DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_NAME = 'STUDY_SESSION' AND COLUMN_NAME = 'MODE'
                """, rs -> rs.next() ? rs.getString(1) : null);
        if (type != null && type.toUpperCase().contains("ENUM")) {
            jdbc.execute("ALTER TABLE STUDY_SESSION ALTER COLUMN MODE SET DATA TYPE VARCHAR(20)");
            log.info("Columna STUDY_SESSION.MODE convertida de ENUM a VARCHAR(20).");
        }
    }
}
