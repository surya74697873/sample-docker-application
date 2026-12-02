# notes-api (Spring Boot)

A lightweight REST API for managing notes, built with **Java 21**, **Spring Boot 3**, **PostgreSQL**, and **Redis**.

## Architecture

- **Spring Boot API** (`NotesController.java`): Handles HTTP requests on port `3000` (configurable via `SERVER_PORT`).
- **PostgreSQL 16** (`db`): Stores notes persistently in the `notes` table (`id`, `title`, `body`), auto-created on startup.
- **Redis 7** (`redis`): Caches `GET /notes` under key `notes:all` with a 30-second TTL and invalidates the cache on `POST /notes`.

## Project Structure

```text
.
├── .github/workflows/ci.yml                # GitHub Actions CI workflow
├── src/main/java/com/notes/api/
│   ├── Note.java                           # Note response record
│   ├── NoteRequest.java                    # POST /notes request record
│   ├── NotesApiApplication.java            # Spring Boot entry point
│   ├── NotesController.java                # REST endpoints + schema init + Redis caching
│   └── NotesResponse.java                  # GET /notes response wrapper
├── src/main/resources/application.properties
├── test/api.test.js                        # Integration tests (node:test)
├── .dockerignore                           # Files excluded from Docker build context
├── .gitignore                              # Files excluded from Git
├── compose.yaml                            # Multi-container setup (api, db, redis)
├── Dockerfile                              # Multi-stage Maven + Java 21 JRE image
└── pom.xml                                 # Maven dependencies and build config
```

## Quick Start (Docker Compose)

1. Start the API, PostgreSQL, and Redis containers:
   ```bash
   docker compose up --build
   ```

2. Stop the stack (and remove persisted volumes with `-v`):
   ```bash
   docker compose down -v
   ```

## API Endpoints

- `GET /health` → `{ "status": "ok" }`
- `POST /notes` → `{ "title": "...", "body": "..." }` → `201 Created`
- `GET /notes` → `{ "source": "postgres" | "redis", "data": [...] }`

## Running Tests

With the stack running (`docker compose up -d --build --wait`), run the integration tests:

```bash
node --test test/api.test.js
```
