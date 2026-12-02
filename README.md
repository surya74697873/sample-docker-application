# notes-api

A lightweight REST API for managing notes, built with **Node.js**, **Express**, **PostgreSQL**, and **Redis**.

## Architecture

- **Express API** (`server.js`): Handles HTTP requests on port `3000` (configurable via `PORT`).
- **PostgreSQL 16** (`db`): Stores notes persistently in the `notes` table (`id`, `title`, `body`), auto-created on startup.
- **Redis 7** (`redis`): Caches `GET /notes` under key `notes:all` with a 30-second TTL (`EX: 30`) and invalidates the cache on `POST /notes`.

## Project Structure

```text
.
├── .github/workflows/ci.yml  # GitHub Actions CI & GHCR image publish
├── test/api.test.js          # Integration tests (node:test)
├── .dockerignore             # Files excluded from Docker build context
├── .gitignore                # Files excluded from Git
├── compose.yaml              # Multi-container setup (api, db, redis)
├── Dockerfile                # Production Node 22 Alpine container image
├── package.json              # Dependencies and npm scripts
└── server.js                 # Express application and DB/Redis setup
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

### `GET /health`
Verifies database connectivity (`SELECT 1`).

```bash
curl http://localhost:3000/health
```
Response (`200 OK`):
```json
{ "status": "ok" }
```

### `POST /notes`
Creates a new note in PostgreSQL and invalidates the `notes:all` Redis cache.

```bash
curl -X POST http://localhost:3000/notes \
  -H "Content-Type: application/json" \
  -d '{"title":"First Note","body":"Hello world"}'
```
Response (`201 Created`):
```json
{
  "id": 1,
  "title": "First Note",
  "body": "Hello world"
}
```

### `GET /notes`
Returns all notes ordered by `id DESC`. Reads from Redis if cached; otherwise queries PostgreSQL and caches the result for 30 seconds.

```bash
curl http://localhost:3000/notes
```
Response (`200 OK`):
```json
{
  "source": "postgres",
  "data": [
    {
      "id": 1,
      "title": "First Note",
      "body": "Hello world"
    }
  ]
}
```
Subsequent requests within 30 seconds return `"source": "redis"`.

## Environment Variables

| Variable | Description | Default / Compose Value |
| :--- | :--- | :--- |
| `PORT` | HTTP server port | `3000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgres://notes_user:notes_pass@db:5432/notes_db` |
| `REDIS_URL` | Redis connection URL | `redis://redis:6379` |

## Running Tests

With the stack running (`docker compose up -d --build --wait`), run the Node.js integration tests:

```bash
npm test
```

You can override the target URL with `API_URL` (defaults to `http://localhost:3000`).

## CI/CD

GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on `push` and `pull_request` to `main`:
- Checks JavaScript syntax and validates `compose.yaml`.
- Boots the Docker Compose stack and runs `npm test`.
- On pushes to `main`, builds and pushes the Docker image to GitHub Container Registry (`ghcr.io/<owner>/<repo>`).
