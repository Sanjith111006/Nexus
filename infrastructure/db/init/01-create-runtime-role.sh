#!/bin/sh
set -eu

# The owner role is created by the official PostgreSQL image. Create the
# least-privilege runtime role before Flyway runs V1, which grants it access
# to the nexus schema and application tables.
psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=runtime_password="$NEXUS_DB_PASSWORD" <<'SQL'
CREATE ROLE nexus_app LOGIN PASSWORD :'runtime_password';
SQL
