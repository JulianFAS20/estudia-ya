package com.estudiaya.question;

import com.estudiaya.material.StudyMaterial;
import jakarta.persistence.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "question")
public class Question {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private StudyMaterial material;

    @Column(length = 200)
    private String topic;

    @Column(nullable = false, length = 4000)
    private String statement;

    /** Explicación específica de por qué la respuesta correcta es la correcta. */
    @Column(nullable = false, length = 6000)
    private String justification;

    private int position;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("position ASC")
    private List<QuestionOption> options = new ArrayList<>();

    protected Question() {}

    public Question(String topic, String statement, String justification) {
        this.topic = topic;
        this.statement = statement;
        this.justification = justification;
    }

    public void addOption(String text, boolean correct) {
        options.add(new QuestionOption(this, text, correct, options.size()));
    }

    public QuestionOption correctOption() {
        return options.stream().filter(QuestionOption::isCorrect).findFirst()
                .orElseThrow(() -> new IllegalStateException("La pregunta " + id + " no tiene respuesta correcta"));
    }

    public void setMaterial(StudyMaterial m) { this.material = m; }
    public void setPosition(int position) { this.position = position; }

    public Long getId() { return id; }
    public StudyMaterial getMaterial() { return material; }
    public String getTopic() { return topic; }
    public String getStatement() { return statement; }
    public String getJustification() { return justification; }
    public int getPosition() { return position; }
    public List<QuestionOption> getOptions() { return options; }
}
