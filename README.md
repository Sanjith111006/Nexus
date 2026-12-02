# NEXUS — Indoor Navigation

Monorepo for NEXUS: a Next.js frontend (`frontend/`) and a Spring Boot backend with a pure-Java routing engine (`backend/`). Product and technical documents live in `docs/` (start with `docs/AGENTS.md`).

## Backend: run locally

Requirements: Java 21, Maven 3.9+, PostgreSQL 16 (Docker is the easiest way to get it).

1. Start PostgreSQL with a `nexus` database. Using Docker:

   ```sh
   docker run -d --name nexus-db -p 5432:5432 -e POSTGRES_DB=nexus -e POSTGRES_USER=nexus_owner -e POSTGRES_PASSWORD=<local password> postgres:16-alpine
   ```

   With a single database user, use it for both the runtime and the migration variables. For the two-role setup (DATABASE.md §8.2), create a `nexus_app` login role before the first start; migrations grant it the runtime privileges.

2. Copy `backend/.env.example` to `backend/.env` and fill in local values (never commit `.env`). Required: `SPRING_PROFILES_ACTIVE`, `NEXUS_DB_URL`, `NEXUS_DB_USERNAME`, `NEXUS_DB_PASSWORD`, `NEXUS_JWT_SECRET` (≥ 32 random bytes, base64), `NEXUS_ALLOWED_ORIGINS`, and on first run `NEXUS_ADMIN_EMAIL` / `NEXUS_ADMIN_PASSWORD`. Set `NEXUS_SEED_SAMPLE_DATA=true` to load the "NEXUS Demo Block" building.

3. Export the variables and start the backend:

   ```sh
   cd backend
   set -a && . ./.env && set +a
   mvn -q install -DskipTests
   mvn -pl app spring-boot:run
   ```

   Flyway creates the schema on startup, the seed loads if enabled, and the admin account is created from the environment. Check `http://localhost:8080/actuator/health` (`{"status":"UP"}`); Swagger UI is at `http://localhost:8080/swagger-ui.html` in the `local` profile.

## Backend: tests

```sh
cd backend
mvn verify
```

Integration tests start PostgreSQL with Testcontainers (Docker required). Without Docker, point them at an empty database instead with `NEXUS_TEST_DB_URL`, `NEXUS_TEST_DB_USERNAME` and `NEXUS_TEST_DB_PASSWORD`.

`docs/openapi.json` must match the code; after changing an endpoint or DTO, regenerate it with `mvn verify -Dnexus.openapi.write=true` and commit it.

## Frontend

See `frontend/` (`npm install`, `npm run dev`). Copy `frontend/.env.example` to `.env.local`: `NEXUS_API_ORIGIN` is the backend the `/api` rewrite targets (`http://localhost:8080`), and `NEXT_PUBLIC_WS_URL` is the backend's `/ws`.
