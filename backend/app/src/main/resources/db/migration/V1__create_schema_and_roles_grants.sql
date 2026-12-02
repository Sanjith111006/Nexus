-- DATABASE.md §1, §8.2, §10.2: schema `nexus`, owned by the migration role.
-- Runtime grants are applied only when the least-privilege role exists (DATABASE DB2):
-- single-user hosting plans and local databases without `nexus_app` skip them.

CREATE SCHEMA IF NOT EXISTS nexus;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
        EXECUTE 'GRANT USAGE ON SCHEMA nexus TO nexus_app';
        EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA nexus GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO nexus_app';
        EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA nexus GRANT USAGE ON SEQUENCES TO nexus_app';
    END IF;
END
$$;
