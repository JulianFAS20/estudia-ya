package com.estudiaya.material;

import com.estudiaya.ingest.QuestionBank;
import com.estudiaya.material.MaterialDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/materials")
public class MaterialController {

    private final MaterialService service;

    public MaterialController(MaterialService service) {
        this.service = service;
    }

    @GetMapping
    public List<MaterialSummary> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public MaterialDetail detail(@PathVariable Long id) {
        return service.detail(id);
    }

    @GetMapping("/{id}/questions")
    public List<BankQuestionView> questions(@PathVariable Long id) {
        return service.questions(id);
    }

    @GetMapping("/{id}/export")
    public ResponseEntity<QuestionBank> export(@PathVariable Long id) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"banco-" + id + ".json\"")
                .body(service.export(id));
    }

    /** Crea un material subiendo documentos (PDF, DOCX, PPTX, TXT, MD) o bancos JSON. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public MaterialDetail upload(@RequestParam String name,
                                 @RequestParam(required = false) String description,
                                 @RequestParam("files") List<MultipartFile> files) {
        return service.createFromUploads(name, description, files);
    }

    /** Crea un material a partir de un banco de preguntas en JSON. */
    @PostMapping(path = "/import", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public MaterialDetail importBank(@Valid @RequestBody QuestionBank bank) {
        return service.importBank(bank, null);
    }

    @PostMapping(path = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public MaterialDetail addDocuments(@PathVariable Long id, @RequestParam("files") List<MultipartFile> files) {
        return service.addDocuments(id, files);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }
}
