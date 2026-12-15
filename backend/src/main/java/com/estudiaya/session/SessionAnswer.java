package com.estudiaya.session;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "session_answer")
public class SessionAnswer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private StudySession session;

    @Column(nullable = false)
    private Long questionId;

    @Column(nullable = false)
    private Long selectedOptionId;

    private boolean correct;

    @Column(nullable = false)
    private Instant answeredAt = Instant.now();

    protected SessionAnswer() {}

    public SessionAnswer(StudySession session, Long questionId, Long selectedOptionId, boolean correct) {
        this.session = session;
        this.questionId = questionId;
        this.selectedOptionId = selectedOptionId;
        this.correct = correct;
    }

    public Long getQuestionId() { return questionId; }
    public Long getSelectedOptionId() { return selectedOptionId; }
    public boolean isCorrect() { return correct; }
    public Instant getAnsweredAt() { return answeredAt; }
}
