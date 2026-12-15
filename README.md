# Estudia Ya

Aplicación para estudiar a partir de tus propios documentos.

- **3 rondas de afianzamiento**: en cada una aparecen *todas* las preguntas del material. Si fallas, ves al instante la respuesta correcta y la justificación de por qué lo es.
- **Simulacro de evaluación**: se desbloquea al completar las 3 rondas. No muestra respuestas hasta el final; luego repasas tus fallos con su justificación.
- **Nunca el mismo formulario**: preguntas y opciones se barajan en cada sesión. El backend guarda la huella (SHA-256) de cada formulario y vuelve a barajar si saliera uno repetido o con el mismo orden que la sesión anterior.
- **Repasar mis falladas**: estudia solo las preguntas cuya última respuesta fue incorrecta (o las falladas de una sesión concreta, desde su resultado). Al acertarlas salen de la lista. No cuenta como ronda ni interrumpe la ronda en curso.
- Pantalla de estudio a la medida de la ventana: pregunta, opciones, explicación y botón *Siguiente* visibles sin hacer scroll.
- Progreso, historial, "preguntas para reforzar" (las que más fallas) y banco de preguntas con buscador.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 22.2 (componentes standalone, signals, lazy routes) · Node 26 LTS para compilar · nginx 1.30 |
| Backend | Java 27 (Eclipse Temurin) + Spring Boot 4.1 (Web MVC, Data JPA, Validation) |
| Base de datos | H2 en archivo (`backend/data/`) — se cambia a PostgreSQL solo con la URL del datasource |
| Documentos | Apache POI (DOCX, PPTX) y PDFBox (PDF) |
| Generación de preguntas | Claude (`claude-opus-5-5`) vía SDK oficial `anthropic-java`, opcional |

## Inicio rápido en Windows: `start-local.bat`

Doble clic en **`start-local.bat`** (requiere Docker Desktop; si no está abierto, el script lo inicia):

1. Construye e inicia backend y frontend con Docker Compose.
2. Si el puerto `4200` (o el de `APP_PORT`) está ocupado, usa el siguiente libre (4201, 4202…) y te lo indica.
3. Abre el navegador cuando la app está lista.
4. Al **cerrar la ventana**, presionar **Q** o **Ctrl+C**: detiene la app y elimina sus contenedores e imágenes. Tu progreso (volumen `estudiaya-data`) se conserva.

Si no existe `.env`, lo crea desde `.env.example`.

## Ejecutar con Docker manualmente

1. Crea tu archivo de variables local (no se versiona) y pon tu API key de Anthropic:

```bash
cp .env.example .env
```

2. Levanta backend y frontend juntos:

```bash
docker compose up -d --build
```

Abre http://localhost:4200. El frontend (nginx) sirve Angular y redirige `/api` al backend; el backend no se expone fuera de Docker. El progreso se guarda en el volumen `estudiaya-data`.

| Acción | Comando |
|---|---|
| Ver logs | `docker compose logs -f backend` |
| Detener | `docker compose down` |
| Borrar también el progreso | `docker compose down -v` |
| Aplicar un cambio de `.env` | `docker compose up -d` |

## Ejecutar sin Docker (desarrollo)

Requiere JDK 27, Maven 3.9+ y Node 22.22+/24.15+/26.

Backend (puerto 8080):

```bash
cd backend && mvn spring-boot:run
```

Frontend (puerto 4200, con proxy a `/api`):

```bash
cd frontend && npm start
```

Abre http://localhost:4200. La primera vez se carga el material **Desarrollo Seguro 2026** (80 preguntas con justificación).

## Subir documentos

- **Banco JSON** (`.json`): se importa directamente. Formato:

```json
{
  "name": "Mi material",
  "description": "opcional",
  "questions": [
    {
      "topic": "Tema",
      "statement": "¿Pregunta?",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 1,
      "justification": "Por qué B es correcta y por qué las otras no."
    }
  ]
}
```

- **PDF, DOCX, PPTX, TXT, MD**: se extrae el texto y Claude genera el banco completo (incluye las preguntas que ya traiga el documento, determina la respuesta correcta y escribe la justificación). Requiere `ANTHROPIC_API_KEY`: con Docker va en `.env`; sin Docker, como variable de entorno del backend.

> **Seguridad:** `.env`, las carpetas `.claude/` y los archivos `CLAUDE.md` están en `.gitignore` y en los `.dockerignore`: nunca se versionan ni se copian a las imágenes. Solo `.env.example` (sin valores) se sube al repositorio.

Sin la clave la app funciona igual con bancos JSON. Cada material se puede exportar a JSON desde su página.

## API principal

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/materials` | Lista con progreso |
| POST | `/api/materials` (multipart) | Crear desde documentos |
| POST | `/api/materials/import` | Crear desde JSON |
| GET | `/api/materials/{id}` | Detalle, progreso, historial |
| POST | `/api/materials/{id}/sessions` | Iniciar `REINFORCEMENT` o `EXAM` |
| POST | `/api/sessions/{id}/answers` | Responder (devuelve justificación en afianzamiento) |
| POST | `/api/sessions/{id}/finish` | Terminar y obtener resultado |

La respuesta correcta nunca se envía al navegador antes de responder: se valida en el servidor.
