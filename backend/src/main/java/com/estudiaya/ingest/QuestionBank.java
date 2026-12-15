package com.estudiaya.ingest;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Formato de intercambio de un banco de preguntas (importación/exportación JSON
 * y salida de la generación con IA).
 */
public record QuestionBank(
        @NotBlank String name,
        String description,
        @NotEmpty @Valid List<BankQuestion> questions) {

    public record BankQuestion(
            String topic,
            @NotBlank String statement,
            @NotEmpty @Size(min = 2, max = 8) List<@NotBlank String> options,
            @Min(0) int correctIndex,
            @NotBlank String justification) {
    }
}
