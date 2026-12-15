package com.estudiaya.session;

import java.util.*;

/**
 * Calcula las preguntas "por dominar": aquellas cuya respuesta más reciente (en cualquier
 * ronda, simulacro o repaso) fue incorrecta. Al acertarlas en un repaso dejan de estar pendientes.
 */
public final class MistakeTracker {

    private MistakeTracker() {}

    public static Set<Long> pending(Collection<StudySession> sessions) {
        Map<Long, SessionAnswer> latest = new HashMap<>();
        for (StudySession s : sessions) {
            for (SessionAnswer a : s.getAnswers()) {
                latest.merge(a.getQuestionId(), a,
                        (prev, cur) -> cur.getAnsweredAt().isAfter(prev.getAnsweredAt()) ? cur : prev);
            }
        }
        Set<Long> pending = new LinkedHashSet<>();
        latest.forEach((questionId, answer) -> {
            if (!answer.isCorrect()) pending.add(questionId);
        });
        return pending;
    }
}
