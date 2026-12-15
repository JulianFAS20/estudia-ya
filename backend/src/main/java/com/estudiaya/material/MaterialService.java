package com.estudiaya.material;

import com.estudiaya.common.BusinessException;
import com.estudiaya.common.NotFoundException;
import com.estudiaya.config.EstudiaYaProperties;
import com.estudiaya.ingest.AiQuestionGenerator;
import com.estudiaya.ingest.AiQuestionGenerator.ExtractedDocument;
import com.estudiaya.ingest.DocumentTextExtractor;
import com.estudiaya.ingest.QuestionBank;
import com.estudiaya.material.MaterialDtos.*;
import com.estudiaya.question.Question;
import com.estudiaya.question.QuestionOption;
import com.estudiaya.session.SessionAnswer;
import com.estudiaya.session.MistakeTracker;
import com.estudiaya.session.SessionMode;
import com.estudiaya.session.StudySession;
import com.estudiaya.session.StudySessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class MaterialService {

    private final StudyMaterialRepository materials;
    private final StudySessionRepository sessions;
    private final DocumentTextExtractor extractor;
    private final AiQuestionGenerator generator;
    private final JsonMapper json;
    private final int requiredRounds;

    public MaterialService(StudyMaterialRepository materials, StudySessionRepository sessions,
                           DocumentTextExtractor extractor, AiQuestionGenerator generator,
                           JsonMapper json, EstudiaYaProperties props) {
        this.materials = materials;
        this.sessions = sessions;
        this.extractor = extractor;
        this.generator = generator;
        this.json = json;
        this.requiredRounds = props.reinforcementRounds();
    }

    // ---------------------------------------------------------------- consultas

    @Transactional(readOnly = true)
    public List<MaterialSummary> list() {
        return materials.findAllByOrderByCreatedAtDesc().stream().map(m -> {
            Progress p = progress(sessions.findByMaterialId(m.getId()));
            return new MaterialSummary(m.getId(), m.getName(), m.getDescription(), m.getQuestions().size(),
                    p.completedRounds(), p.requiredRounds(), p.examUnlocked(), p.bestExamScore(), m.getCreatedAt());
        }).toList();
    }

    @Transactional(readOnly = true)
    public MaterialDetail detail(Long id) {
        StudyMaterial m = get(id);
        List<StudySession> all = sessions.findByMaterialIdOrderByStartedAtDesc(id);

        ActiveSession active = all.stream().filter(s -> s.isActive() && s.getMode() != SessionMode.MISTAKES).findFirst()
                .map(MaterialService::activeView).orElse(null);
        ActiveSession activeReview = all.stream().filter(s -> s.isActive() && s.getMode() == SessionMode.MISTAKES).findFirst()
                .map(MaterialService::activeView).orElse(null);
        int pendingMistakes = MistakeTracker.pending(all).size();

        List<SessionHistory> history = all.stream().filter(StudySession::isFinished)
                .map(s -> new SessionHistory(s.getId(), s.getMode(), s.getRoundNumber(), s.getCorrectCount(),
                        s.getTotalQuestions(), percent(s.getCorrectCount(), s.getTotalQuestions()),
                        s.getStartedAt(), s.getFinishedAt()))
                .toList();

        List<String> topics = m.getQuestions().stream().map(Question::getTopic)
                .filter(t -> t != null && !t.isBlank()).distinct().toList();

        return new MaterialDetail(m.getId(), m.getName(), m.getDescription(), m.sourceFileList(),
                m.getQuestions().size(), topics, progress(all), active, activeReview, pendingMistakes, history,
                weakQuestions(m, all), m.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<BankQuestionView> questions(Long id) {
        return get(id).getQuestions().stream().map(q -> {
            List<QuestionOption> opts = q.getOptions();
            int correct = 0;
            for (int i = 0; i < opts.size(); i++) if (opts.get(i).isCorrect()) correct = i;
            return new BankQuestionView(q.getId(), q.getTopic(), q.getStatement(),
                    opts.stream().map(QuestionOption::getText).toList(), correct, q.getJustification());
        }).toList();
    }

    @Transactional(readOnly = true)
    public QuestionBank export(Long id) {
        StudyMaterial m = get(id);
        return new QuestionBank(m.getName(), m.getDescription(), questions(id).stream()
                .map(q -> new QuestionBank.BankQuestion(q.topic(), q.statement(), q.options(), q.correctIndex(), q.justification()))
                .toList());
    }

    // ---------------------------------------------------------------- creación

    @Transactional
    public MaterialDetail importBank(QuestionBank bank, String sourceName) {
        StudyMaterial m = new StudyMaterial(bank.name().strip(), blankToNull(bank.description()));
        addQuestions(m, bank.questions());
        if (sourceName != null) m.addSourceFile(sourceName);
        materials.save(m);
        return detail(m.getId());
    }

    /**
     * Crea un material a partir de documentos subidos. Los archivos .json se importan como bancos de
     * preguntas; el resto (PDF, DOCX, PPTX, TXT) se envían a la IA para generar preguntas.
     */
    @Transactional
    public MaterialDetail createFromUploads(String name, String description, List<MultipartFile> files) {
        if (name == null || name.isBlank()) throw new BusinessException("El material necesita un nombre.");
        StudyMaterial m = new StudyMaterial(name.strip(), blankToNull(description));
        ingest(m, files);
        materials.save(m);
        return detail(m.getId());
    }

    /** Agrega preguntas de nuevos documentos a un material existente. */
    @Transactional
    public MaterialDetail addDocuments(Long id, List<MultipartFile> files) {
        StudyMaterial m = get(id);
        ingest(m, files);
        return detail(m.getId());
    }

    @Transactional
    public void delete(Long id) {
        StudyMaterial m = get(id);
        sessions.deleteAll(sessions.findByMaterialId(id));
        materials.delete(m);
    }

    private void ingest(StudyMaterial m, List<MultipartFile> files) {
        if (files == null || files.isEmpty()) throw new BusinessException("Sube al menos un documento.");

        List<ExtractedDocument> docs = new ArrayList<>();
        int before = m.getQuestions().size();
        for (MultipartFile f : files) {
            String filename = Objects.requireNonNullElse(f.getOriginalFilename(), "documento");
            byte[] bytes = read(f);
            if (filename.toLowerCase(Locale.ROOT).endsWith(".json")) {
                addQuestions(m, parseBank(filename, bytes).questions());
            } else if (DocumentTextExtractor.isSupported(filename)) {
                String text = extractor.extract(filename, bytes).strip();
                if (text.isEmpty()) {
                    throw new BusinessException("No se encontró texto en " + filename
                            + " (puede que sean imágenes escaneadas).");
                }
                docs.add(new ExtractedDocument(filename, text));
            } else {
                throw new BusinessException("Formato no soportado: " + filename
                        + ". Usa PDF, DOCX, PPTX, TXT, MD o un banco JSON.");
            }
            m.addSourceFile(filename);
        }
        if (!docs.isEmpty()) {
            addQuestions(m, generator.generate(m.getName(), docs));
        }
        if (m.getQuestions().size() == before) throw new BusinessException("Los documentos no produjeron preguntas.");
    }

    private QuestionBank parseBank(String filename, byte[] bytes) {
        try {
            QuestionBank bank = json.readValue(bytes, QuestionBank.class);
            if (bank.questions() == null || bank.questions().isEmpty()) {
                throw new BusinessException(filename + " no contiene preguntas.");
            }
            return bank;
        } catch (JacksonException e) {
            throw new BusinessException(filename + " no es un banco de preguntas JSON válido.");
        }
    }

    private void addQuestions(StudyMaterial m, List<QuestionBank.BankQuestion> bank) {
        // Evita duplicados exactos (mismo enunciado y mismas opciones, en cualquier orden).
        Set<String> existing = m.getQuestions().stream()
                .map(q -> dedupKey(q.getStatement(), q.getOptions().stream().map(QuestionOption::getText).toList()))
                .collect(Collectors.toCollection(HashSet::new));
        int n = 0;
        for (QuestionBank.BankQuestion bq : bank) {
            n++;
            validate(bq, n);
            if (!existing.add(dedupKey(bq.statement(), bq.options()))) continue;
            Question q = new Question(blankToNull(bq.topic()), bq.statement().strip(), bq.justification().strip());
            for (int i = 0; i < bq.options().size(); i++) q.addOption(bq.options().get(i).strip(), i == bq.correctIndex());
            m.addQuestion(q);
        }
    }

    private static void validate(QuestionBank.BankQuestion q, int n) {
        if (q.statement() == null || q.statement().isBlank()) throw new BusinessException("La pregunta " + n + " no tiene enunciado.");
        if (q.options() == null || q.options().size() < 2) throw new BusinessException("La pregunta " + n + " necesita al menos 2 opciones.");
        if (q.options().stream().anyMatch(o -> o == null || o.isBlank())) throw new BusinessException("La pregunta " + n + " tiene opciones vacías.");
        if (q.correctIndex() < 0 || q.correctIndex() >= q.options().size()) throw new BusinessException("La pregunta " + n + " tiene un correctIndex fuera de rango.");
        if (q.justification() == null || q.justification().isBlank()) throw new BusinessException("La pregunta " + n + " no tiene justificación.");
    }

    // ---------------------------------------------------------------- progreso

    private Progress progress(List<StudySession> all) {
        int completed = (int) all.stream()
                .filter(s -> s.getMode() == SessionMode.REINFORCEMENT && s.isFinished()).count();
        Integer best = all.stream().filter(s -> s.getMode() == SessionMode.EXAM && s.isFinished())
                .map(s -> percent(s.getCorrectCount(), s.getTotalQuestions())).max(Integer::compare).orElse(null);
        Integer last = all.stream().filter(StudySession::isFinished)
                .max(Comparator.comparing(StudySession::getFinishedAt))
                .map(s -> percent(s.getCorrectCount(), s.getTotalQuestions())).orElse(null);
        return new Progress(completed, requiredRounds, completed >= requiredRounds, completed + 1, best, last);
    }

    private List<WeakQuestion> weakQuestions(StudyMaterial m, List<StudySession> all) {
        Map<Long, int[]> stats = new HashMap<>(); // [fallos, intentos]
        for (StudySession s : all) {
            for (SessionAnswer a : s.getAnswers()) {
                int[] st = stats.computeIfAbsent(a.getQuestionId(), k -> new int[2]);
                st[1]++;
                if (!a.isCorrect()) st[0]++;
            }
        }
        return m.getQuestions().stream()
                .filter(q -> stats.containsKey(q.getId()) && stats.get(q.getId())[0] > 0)
                .sorted(Comparator.comparingDouble((Question q) -> {
                    int[] st = stats.get(q.getId());
                    return -((double) st[0] / st[1]) - st[0] * 0.01;
                }))
                .limit(5)
                .map(q -> new WeakQuestion(q.getId(), q.getStatement(), q.getTopic(), stats.get(q.getId())[0], stats.get(q.getId())[1]))
                .toList();
    }

    // ---------------------------------------------------------------- utilidades

    private static ActiveSession activeView(StudySession s) {
        return new ActiveSession(s.getId(), s.getMode(), s.getRoundNumber(), s.getAnswers().size(), s.getTotalQuestions());
    }

    public StudyMaterial get(Long id) {
        return materials.findById(id).orElseThrow(() -> new NotFoundException("Material no encontrado"));
    }

    public static int percent(int correct, int total) {
        return total == 0 ? 0 : Math.round(correct * 100f / total);
    }

    private static byte[] read(MultipartFile f) {
        try {
            return f.getBytes();
        } catch (IOException e) {
            throw new BusinessException("No se pudo leer el archivo " + f.getOriginalFilename());
        }
    }

    private static String dedupKey(String statement, List<String> options) {
        return normalize(statement) + "||" + options.stream().map(MaterialService::normalize).sorted()
                .collect(Collectors.joining("|"));
    }

    private static String normalize(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").strip();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }
}
