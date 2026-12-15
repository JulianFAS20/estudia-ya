package com.estudiaya.session;

import com.estudiaya.session.SessionDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class SessionController {

    private final SessionService service;

    public SessionController(SessionService service) {
        this.service = service;
    }

    /** Inicia una ronda, un simulacro o un repaso de falladas, siempre con orden aleatorio nuevo. */
    @PostMapping("/materials/{materialId}/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public SessionView start(@PathVariable Long materialId, @Valid @RequestBody StartSessionRequest req) {
        return service.start(materialId, req.mode(), req.fromSessionId());
    }

    @GetMapping("/sessions/{id}")
    public SessionView get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping("/sessions/{id}/answers")
    public AnswerFeedback answer(@PathVariable Long id, @Valid @RequestBody AnswerRequest req) {
        return service.answer(id, req.questionId(), req.optionId());
    }

    @PostMapping("/sessions/{id}/finish")
    public SessionResult finish(@PathVariable Long id) {
        return service.finish(id);
    }

    @GetMapping("/sessions/{id}/result")
    public SessionResult result(@PathVariable Long id) {
        return service.result(id);
    }
}
