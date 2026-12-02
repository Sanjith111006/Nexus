# NEXUS database operations

This directory contains the database-operational artifacts owned by Person 4. The
authoritative schema remains [DATABASE.md](../docs/DATABASE.md); Flyway SQL in
`backend/app/src/main/resources/db/migration/` is the only way to change it.

## Local PostgreSQL

1. Copy `backend/.env.example` to `backend/.env` and set different strong local
   values for `NEXUS_DB_MIGRATION_PASSWORD` and `NEXUS_DB_PASSWORD`.
2. From the repository root, start the database:

   ```sh
   docker compose --env-file backend/.env -f infrastructure/docker-compose.yml up -d
   ```

   The container creates `nexus_owner` as the Flyway owner and `nexus_app` as
   the runtime login. Flyway grants the runtime role only the privileges it
   needs when the backend first starts.
3. Run the backend with the same `backend/.env`; it applies the immutable
   migrations and validates the schema. Set `NEXUS_SEED_SAMPLE_DATA=true` to
   load the fictional demo building.

To reset only local development data, stop the stack and remove the named
`nexus-postgres-data` volume, then start it again. Never use that procedure
against a shared or production database.

## Migration and recovery rules

- Add schema changes as a new Flyway migration after updating `DATABASE.md`.
  Never edit an existing migration once it has reached `main`.
- Before a production release containing a migration, take a manual snapshot.
- Restore tests use a scratch database, then run Hibernate validation and the
  all-pairs routing test as specified in DATABASE.md §11.
- Production database access is backend-only over TLS; do not copy production
  data into local or test environments.
