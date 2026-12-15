package com.estudiaya.session;

public enum SessionMode {
    /** Ronda de afianzamiento: retroalimentación inmediata con justificación al fallar. */
    REINFORCEMENT,
    /** Simulacro de evaluación: sin retroalimentación hasta terminar. */
    EXAM,
    /** Repaso solo de las preguntas falladas: retroalimentación inmediata, no cuenta como ronda. */
    MISTAKES
}
