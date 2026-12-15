package com.estudiaya.session;

import com.estudiaya.common.BusinessException;
import com.estudiaya.common.NotFoundException;
import com.estudiaya.config.EstudiaYaProperties;
import com.estudiaya.material.MaterialService;
import com.estudiaya.material.StudyMaterial;
import com.estudiaya.question.Question;
import com.estudiaya.question.QuestionOption;
import com.estudiaya.session.SessionDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class SessionService {

    /** Intentos máximos para encontrar un orden nunca usado antes. */
    private static final int MAX_SHUFFLE_ATTEMPTS = 200;

    private final StudySessionRepository sessions;
    private final MaterialService materials;
    private final int requiredRounds;
    private final Random random = new SecureRandom();

    public SessionService(StudySessionRepository sessions, MaterialService materials, EstudiaYaProperties props) {
        this.sessions = sessions;
        this.materials = materials;
        this.requiredRounds = props.reinforcementRounds();
    }

    // ---------------------------------------------------------------- iniciar

    @Transactional
    public SessionView start(Long materialId, SessionMode mode, Long fromSessionId) {
        StudyMaterial material = materials.get(materialId);
        if (material.getQuestions().isEmpty()) throw new BusinessException("Este material todavía no tiene preguntas.");

        List<StudySession> previous = sessions.findByMaterialIdOrderByStartedAtDesc(materialId);
        int completedRounds = (int) previous.stream()
                .filter(s -> s.getMode() == SessionMode.REINFORCEMENT && s.isFinished()).count();

        if (mode == SessionMode.EXAM && completedRounds < requiredRounds) {
            throw new BusinessException("Completa las " + requiredRounds + " rondas de afianzamiento antes de la evaluación ("
                    + completedRounds + "/" + requiredRounds + ").");
        }

        Set<Long> only = null;
        if (mode == SessionMode.MISTAKES) {
            only = mistakesToReview(materialId, previous, fromSessionId);
            // Un repaso no interrumpe la ronda o el simulacro en curso; solo reemplaza otro repaso.
            previous.stream().filter(s -> s.isActive() && s.getMode() == SessionMode.MISTAKES)
                    .forEach(StudySession::abandon);
        } else {
            // Solo puede haber una ronda o simulacro en curso por material.
            previous.stream().filter(StudySession::isActive).forEach(StudySession::abandon);
        }

        SessionLayout layout = uniqueLayout(material, previous, only);
        Integer round = mode == SessionMode.REINFORCEMENT ? completedRounds + 1 : null;
        StudySession session = sessions.save(new StudySession(material, mode, round, layout));
        return view(session);
    }

    /**
     * Baraja preguntas y opciones hasta obtener un formulario que nunca se haya presentado antes y
     * cuyo orden de preguntas sea distinto al de la sesión inmediatamente anterior.
     */
    SessionLayout uniqueLayout(StudyMaterial material, List<StudySession> previous, Set<Long> only) {
        Map<Long, List<Long>> options = new LinkedHashMap<>();
        for (Question q : material.getQuestions()) {
            if (only != null && !only.contains(q.getId())) continue;
            options.put(q.getId(), q.getOptions().stream().map(QuestionOption::getId).toList());
        }
        Set<String> usedSignatures = previous.stream().map(StudySession::getSignature).collect(Collectors.toSet());
        SessionLayout last = previous.isEmpty() ? null : previous.get(0).parsedLayout();

        SessionLayout candidate = null;
        for (int i = 0; i < MAX_SHUFFLE_ATTEMPTS; i++) {
            candidate = SessionLayout.shuffle(options, random);
            boolean repeated = usedSignatures.contains(candidate.signature());
            boolean sameOrder = options.size() > 2 && candidate.sameQuestionOrderAs(last);
            if (!repeated && !sameOrder) return candidate;
        }
        // Con muy pocas preguntas puede que ya no existan combinaciones nuevas.
        return candidate;
    }

    private Set<Long> mistakesToReview(Long materialId, List<StudySession> previous, Long fromSessionId) {
        Set<Long> ids;
        if (fromSessionId != null) {
            StudySession source = find(fromSessionId);
            if (!source.getMaterial().getId().equals(materialId)) {
                throw new BusinessException("La sesión indicada no pertenece a este material.");
            }
            ids = source.getAnswers().stream().filter(a -> !a.isCorrect())
                    .map(SessionAnswer::getQuestionId).collect(Collectors.toCollection(LinkedHashSet::new));
            if (ids.isEmpty()) throw new BusinessException("En esa sesión no fallaste ninguna pregunta.");
        } else {
            ids = MistakeTracker.pending(previous);
            if (ids.isEmpty()) throw new BusinessException("No tienes preguntas falladas pendientes. ¡Buen trabajo!");
        }
        return ids;
    }

    // ---------------------------------------------------------------- consultar

    @Transactional(readOnly = true)
    public SessionView get(Long sessionId) {
        return view(find(sessionId));
    }

    private SessionView view(StudySession s) {
        Map<Long, Question> questions = questionsById(s.getMaterial());
        Map<Long, SessionAnswer> answers = s.getAnswers().stream()
                .collect(Collectors.toMap(SessionAnswer::getQuestionId, Function.identity()));

        List<QuestionView> views = new ArrayList<>();
        int number = 1;
        for (SessionLayout.Item item : s.parsedLayout().items()) {
            Question q = questions.get(item.questionId());
            if (q == null) continue; // pregunta eliminada después de iniciar la sesión
            Map<Long, QuestionOption> opts = q.getOptions().stream()
                    .collect(Collectors.toMap(QuestionOption::getId, Function.identity()));
            List<OptionView> optionViews = item.optionIds().stream().filter(opts::containsKey)
                    .map(id -> new OptionView(id, opts.get(id).getText())).toList();
            SessionAnswer a = answers.get(q.getId());
            views.add(new QuestionView(q.getId(), number++, q.getTopic(), q.getStatement(), optionViews,
                    a == null ? null : feedback(s, q, a)));
        }
        boolean revealScore = s.getMode() != SessionMode.EXAM || s.isFinished();
        return new SessionView(s.getId(), s.getMaterial().getId(), s.getMaterial().getName(), s.getMode(),
                s.getRoundNumber(), requiredRounds, s.getTotalQuestions(), s.getAnswers().size(),
                revealScore ? s.getCorrectCount() : null, s.isFinished(), views);
    }

    // ---------------------------------------------------------------- responder

    @Transactional
    public AnswerFeedback answer(Long sessionId, Long questionId, Long optionId) {
        StudySession s = find(sessionId);
        if (!s.isActive()) throw new BusinessException("Esta sesión ya no está activa.");

        SessionLayout.Item item = s.parsedLayout().find(questionId)
                .orElseThrow(() -> new BusinessException("La pregunta no pertenece a esta sesión."));
        if (!item.optionIds().contains(optionId)) throw new BusinessException("La opción no pertenece a la pregunta.");
        if (s.getAnswers().stream().anyMatch(a -> a.getQuestionId().equals(questionId))) {
            throw new BusinessException("Esta pregunta ya fue respondida.");
        }

        Question q = questionsById(s.getMaterial()).get(questionId);
        if (q == null) throw new NotFoundException("Pregunta no encontrada");
        boolean correct = q.correctOption().getId().equals(optionId);

        SessionAnswer answer = new SessionAnswer(s, questionId, optionId, correct);
        s.registerAnswer(answer);
        return feedback(s, q, answer);
    }

    private AnswerFeedback feedback(StudySession s, Question q, SessionAnswer a) {
        if (s.getMode() == SessionMode.EXAM && !s.isFinished()) {
            return new AnswerFeedback(q.getId(), a.getSelectedOptionId(), null, null, null);
        }
        return new AnswerFeedback(q.getId(), a.getSelectedOptionId(), a.isCorrect(),
                q.correctOption().getId(), q.getJustification());
    }

    // ---------------------------------------------------------------- terminar

    @Transactional
    public SessionResult finish(Long sessionId) {
        StudySession s = find(sessionId);
        if (s.isAbandoned()) throw new BusinessException("Esta sesión fue reemplazada por otra más reciente.");
        if (s.getMode() != SessionMode.EXAM && s.getAnswers().size() < s.getTotalQuestions()) {
            throw new BusinessException("Responde todas las preguntas para terminar.");
        }
        s.finish();
        return result(s);
    }

    @Transactional(readOnly = true)
    public SessionResult result(Long sessionId) {
        StudySession s = find(sessionId);
        if (!s.isFinished()) throw new BusinessException("La sesión aún no ha terminado.");
        return result(s);
    }

    private SessionResult result(StudySession s) {
        Map<Long, Question> questions = questionsById(s.getMaterial());
        Map<Long, SessionAnswer> answers = s.getAnswers().stream()
                .collect(Collectors.toMap(SessionAnswer::getQuestionId, Function.identity()));

        List<ReviewItem> review = new ArrayList<>();
        int number = 1;
        for (SessionLayout.Item item : s.parsedLayout().items()) {
            Question q = questions.get(item.questionId());
            if (q == null) continue;
            SessionAnswer a = answers.get(q.getId());
            String selected = a == null ? null : q.getOptions().stream()
                    .filter(o -> o.getId().equals(a.getSelectedOptionId())).map(QuestionOption::getText).findFirst().orElse(null);
            review.add(new ReviewItem(q.getId(), number++, q.getTopic(), q.getStatement(), selected,
                    q.correctOption().getText(), a != null && a.isCorrect(), a == null, q.getJustification()));
        }

        List<StudySession> all = sessions.findByMaterialId(s.getMaterial().getId());
        long completedRounds = all.stream()
                .filter(x -> x.getMode() == SessionMode.REINFORCEMENT && x.isFinished()).count();
        Instant end = s.getFinishedAt() == null ? Instant.now() : s.getFinishedAt();
        return new SessionResult(s.getId(), s.getMaterial().getId(), s.getMaterial().getName(), s.getMode(),
                s.getRoundNumber(), requiredRounds, s.getTotalQuestions(), s.getAnswers().size(), s.getCorrectCount(),
                MaterialService.percent(s.getCorrectCount(), s.getTotalQuestions()),
                Duration.between(s.getStartedAt(), end).toSeconds(), completedRounds >= requiredRounds,
                MistakeTracker.pending(all).size(), review);
    }

    // ---------------------------------------------------------------- utilidades

    private StudySession find(Long id) {
        return sessions.findById(id).orElseThrow(() -> new NotFoundException("Sesión no encontrada"));
    }

    private static Map<Long, Question> questionsById(StudyMaterial m) {
        return m.getQuestions().stream().collect(Collectors.toMap(Question::getId, Function.identity()));
    }
}
