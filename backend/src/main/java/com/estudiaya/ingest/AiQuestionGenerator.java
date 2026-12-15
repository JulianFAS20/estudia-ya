package com.estudiaya.ingest;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.StructuredMessage;
import com.anthropic.models.messages.StructuredMessageCreateParams;
import com.estudiaya.common.BusinessException;
import com.estudiaya.config.EstudiaYaProperties;
import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.List;

/**
 * Genera preguntas de selección múltiple, con su justificación, a partir del texto de los
 * documentos de estudio usando Claude. Solo se activa si hay ANTHROPIC_API_KEY.
 */
@Component
public class AiQuestionGenerator {

    private static final Logger log = LoggerFactory.getLogger(AiQuestionGenerator.class);

    private static final String SYSTEM_PROMPT = """
            Eres un tutor experto que prepara a un estudiante para una evaluación de selección múltiple.
            Recibirás el contenido de uno o varios documentos de estudio (temarios, presentaciones,
            listados de posibles preguntas, apuntes).

            Tu tarea es construir el banco de preguntas completo para estudiar ese material:
            1. Si los documentos ya contienen preguntas con opciones, inclúyelas TODAS (sin duplicados
               exactos), corrigiendo errores evidentes de digitalización (OCR) sin cambiar su sentido.
               Determina cuál es la opción correcta usando tu conocimiento del tema.
            2. Genera además preguntas nuevas que cubran los conceptos del material que no estén
               preguntados todavía, con el mismo estilo y nivel de exigencia.
            3. Cada pregunta tiene exactamente 4 opciones plausibles, una sola correcta.
               correctIndex es la posición (desde 0) de la opción correcta dentro de options.
            4. La justificación debe ser específica: explica por qué la opción correcta es la correcta
               (con el concepto clave que el estudiante debe recordar) y, en una o dos frases, por qué
               las alternativas más tentadoras son incorrectas. No repitas el enunciado.
            5. topic es el tema corto al que pertenece la pregunta (p. ej. "Seguridad en APIs").
            Escribe todo en el mismo idioma que los documentos.
            """;

    private final EstudiaYaProperties.Ai config;
    private volatile AnthropicClient client;

    public AiQuestionGenerator(EstudiaYaProperties props) {
        this.config = props.ai();
    }

    public boolean isEnabled() {
        return config.enabled();
    }

    /** Estructura que se le pide a Claude que devuelva (structured outputs). */
    public record GeneratedBank(
            @JsonPropertyDescription("Banco completo de preguntas") List<GeneratedQuestion> questions) {}

    public record GeneratedQuestion(
            @JsonPropertyDescription("Tema corto de la pregunta") String topic,
            @JsonPropertyDescription("Enunciado de la pregunta") String statement,
            @JsonPropertyDescription("Exactamente 4 opciones de respuesta") List<String> options,
            @JsonPropertyDescription("Índice (desde 0) de la opción correcta") int correctIndex,
            @JsonPropertyDescription("Justificación específica de por qué esa es la respuesta correcta") String justification) {}

    public List<QuestionBank.BankQuestion> generate(String materialName, List<ExtractedDocument> documents) {
        if (!isEnabled()) {
            throw new BusinessException("La generación automática no está activa: configura la variable "
                    + "ANTHROPIC_API_KEY en el backend, o sube un banco de preguntas en formato JSON.");
        }

        StringBuilder user = new StringBuilder("Material de estudio: ").append(materialName).append("\n\n");
        for (ExtractedDocument doc : documents) {
            user.append("<documento nombre=\"").append(doc.filename()).append("\">\n")
                    .append(doc.text()).append("\n</documento>\n\n");
        }
        user.append("Construye el banco de preguntas completo para este material.");

        StructuredMessageCreateParams<GeneratedBank> params = MessageCreateParams.builder()
                .model(config.model())
                .maxTokens(config.maxTokens())
                .system(SYSTEM_PROMPT)
                .outputConfig(GeneratedBank.class)
                .addUserMessage(user.toString())
                // Si el modelo rechaza la solicitud, el servidor reintenta con un modelo alternativo.
                .putAdditionalHeader("anthropic-beta", "server-side-fallback-2026-07-01")
                .putAdditionalBodyProperty("fallbacks", JsonValue.from("default"))
                .build();

        StructuredMessage<GeneratedBank> response;
        try {
            response = client().messages().create(params);
        } catch (AnthropicServiceException e) {
            log.error("Error llamando a la API de Claude (status {})", e.statusCode(), e);
            throw new BusinessException("No se pudieron generar las preguntas con IA (error " + e.statusCode()
                    + "). Inténtalo de nuevo más tarde.");
        }

        if (response.stopReason().map(StopReason.REFUSAL::equals).orElse(false)) {
            throw new BusinessException("El modelo no pudo procesar este material. Revisa el contenido del documento.");
        }
        if (response.stopReason().map(StopReason.MAX_TOKENS::equals).orElse(false)) {
            throw new BusinessException("El material es demasiado extenso para generarlo de una vez. "
                    + "Divídelo en varios documentos y súbelos por partes.");
        }

        List<QuestionBank.BankQuestion> result = response.content().stream()
                .flatMap(block -> block.text().stream())
                .flatMap(typed -> typed.text().questions().stream())
                .filter(q -> q.options() != null && q.options().size() >= 2
                        && q.correctIndex() >= 0 && q.correctIndex() < q.options().size())
                .map(q -> new QuestionBank.BankQuestion(q.topic(), q.statement(), q.options(), q.correctIndex(), q.justification()))
                .toList();

        if (result.isEmpty()) {
            throw new BusinessException("No se pudieron generar preguntas a partir de los documentos.");
        }
        return result;
    }

    private AnthropicClient client() {
        if (client == null) {
            synchronized (this) {
                if (client == null) {
                    client = AnthropicOkHttpClient.builder()
                            .apiKey(config.apiKey())
                            .timeout(Duration.ofMinutes(10))
                            .build();
                }
            }
        }
        return client;
    }

    public record ExtractedDocument(String filename, String text) {}
}
