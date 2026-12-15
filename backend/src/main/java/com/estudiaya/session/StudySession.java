package com.estudiaya.session;

import com.estudiaya.material.StudyMaterial;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "study_session")
public class StudySession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private StudyMaterial material;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR) // texto libre: agregar modos no exige cambiar el esquema
    @Column(nullable = false, length = 20)
    private SessionMode mode;

    /** Número de ronda de afianzamiento (1, 2, 3...). Nulo en evaluación y en repaso de falladas. */
    private Integer roundNumber;

    /**
     * Orden aleatorio de preguntas y opciones de esta sesión:
     * "idPregunta:idOpcion,idOpcion,...|idPregunta:..."
     */
    @Column(nullable = false, length = 60000)
    private String layout;

    /** Huella del layout; se usa para garantizar que nunca se repita un formulario. */
    @Column(nullable = false, length = 64)
    private String signature;

    private int totalQuestions;
    private int correctCount;

    @Column(nullable = false)
    private Instant startedAt = Instant.now();
    private Instant finishedAt;
    private boolean abandoned;

    @OneToMany(mappedBy = "session", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("answeredAt ASC")
    private List<SessionAnswer> answers = new ArrayList<>();

    protected StudySession() {}

    public StudySession(StudyMaterial material, SessionMode mode, Integer roundNumber, SessionLayout layout) {
        this.material = material;
        this.mode = mode;
        this.roundNumber = roundNumber;
        this.layout = layout.serialize();
        this.signature = layout.signature();
        this.totalQuestions = layout.items().size();
    }

    public SessionLayout parsedLayout() {
        return SessionLayout.parse(layout);
    }

    public void registerAnswer(SessionAnswer answer) {
        answers.add(answer);
        if (answer.isCorrect()) correctCount++;
    }

    public void finish() {
        if (finishedAt == null) finishedAt = Instant.now();
    }

    public void abandon() {
        abandoned = true;
    }

    public boolean isFinished() { return finishedAt != null; }
    public boolean isActive() { return finishedAt == null && !abandoned; }

    public Long getId() { return id; }
    public StudyMaterial getMaterial() { return material; }
    public SessionMode getMode() { return mode; }
    public Integer getRoundNumber() { return roundNumber; }
    public String getSignature() { return signature; }
    public int getTotalQuestions() { return totalQuestions; }
    public int getCorrectCount() { return correctCount; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getFinishedAt() { return finishedAt; }
    public boolean isAbandoned() { return abandoned; }
    public List<SessionAnswer> getAnswers() { return answers; }
}
