package com.estudiaya.material;

import com.estudiaya.session.SessionMode;

import java.time.Instant;
import java.util.List;

public final class MaterialDtos {

    private MaterialDtos() {}

    public record MaterialSummary(Long id, String name, String description, int questionCount,
                                  int completedRounds, int requiredRounds, boolean examUnlocked,
                                  Integer bestExamScore, Instant createdAt) {}

    public record MaterialDetail(Long id, String name, String description, List<String> sourceFiles,
                                 int questionCount, List<String> topics, Progress progress,
                                 ActiveSession activeSession, ActiveSession activeReview,
                                 int pendingMistakes, List<SessionHistory> history,
                                 List<WeakQuestion> weakQuestions, Instant createdAt) {}

    public record Progress(int completedRounds, int requiredRounds, boolean examUnlocked,
                           int nextRoundNumber, Integer bestExamScore, Integer lastScore) {}

    public record ActiveSession(Long id, SessionMode mode, Integer roundNumber, int answered, int total) {}

    public record SessionHistory(Long id, SessionMode mode, Integer roundNumber, int correct, int total,
                                 int scorePercent, Instant startedAt, Instant finishedAt) {}

    /** Preguntas en las que más se ha fallado, para reforzar. */
    public record WeakQuestion(Long id, String statement, String topic, int failures, int attempts) {}

    public record BankQuestionView(Long id, String topic, String statement, List<String> options,
                                   int correctIndex, String justification) {}
}
