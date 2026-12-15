package com.estudiaya.session;

import jakarta.validation.constraints.NotNull;

import java.util.List;

public final class SessionDtos {

    private SessionDtos() {}

    /** {@code fromSessionId} (solo en MISTAKES): repasar las falladas de esa sesión en lugar de todas las pendientes. */
    public record StartSessionRequest(@NotNull SessionMode mode, Long fromSessionId) {}

    public record AnswerRequest(@NotNull Long questionId, @NotNull Long optionId) {}

    public record OptionView(Long id, String text) {}

    /**
     * Pregunta tal como se muestra en la sesión. La respuesta correcta nunca se envía antes de
     * que el estudiante responda.
     */
    public record QuestionView(Long id, int number, String topic, String statement, List<OptionView> options,
                               AnswerFeedback answer) {}

    /**
     * Resultado de responder. En evaluación solo se confirma la opción elegida (correct y
     * correctOptionId van nulos hasta terminar).
     */
    public record AnswerFeedback(Long questionId, Long selectedOptionId, Boolean correct,
                                 Long correctOptionId, String justification) {}

    public record SessionView(Long id, Long materialId, String materialName, SessionMode mode,
                              Integer roundNumber, int requiredRounds, int total, int answered,
                              Integer correct, boolean finished, List<QuestionView> questions) {}

    public record ReviewItem(Long questionId, int number, String topic, String statement,
                             String selectedOption, String correctOption, boolean correct,
                             boolean unanswered, String justification) {}

    public record SessionResult(Long id, Long materialId, String materialName, SessionMode mode,
                                Integer roundNumber, int requiredRounds, int total, int answered,
                                int correct, int scorePercent, long durationSeconds,
                                boolean examUnlocked, int pendingMistakes, List<ReviewItem> review) {}
}
