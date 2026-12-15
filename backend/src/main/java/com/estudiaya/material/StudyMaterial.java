package com.estudiaya.material;

import com.estudiaya.question.Question;
import jakarta.persistence.*;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "study_material")
public class StudyMaterial {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(length = 2000)
    private String description;

    /** Nombres de los documentos de origen, separados por salto de línea. */
    @Column(length = 4000)
    private String sourceFiles;

    @Column(nullable = false)
    private Instant createdAt = Instant.now();

    @OneToMany(mappedBy = "material", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<Question> questions = new ArrayList<>();

    protected StudyMaterial() {}

    public StudyMaterial(String name, String description) {
        this.name = name;
        this.description = description;
    }

    public void addQuestion(Question q) {
        q.setMaterial(this);
        q.setPosition(questions.size());
        questions.add(q);
    }

    public void addSourceFile(String filename) {
        sourceFiles = (sourceFiles == null || sourceFiles.isBlank()) ? filename : sourceFiles + "\n" + filename;
    }

    public List<String> sourceFileList() {
        return sourceFiles == null || sourceFiles.isBlank() ? List.of() : List.of(sourceFiles.split("\n"));
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
    public List<Question> getQuestions() { return questions; }
}
