-- DATABASE.md §4.7
CREATE TABLE obstacles (
    id          BIGINT GENERATED ALWAYS AS IDENTITY,
    edge_id     BIGINT       NOT NULL,
    reason      VARCHAR(200),
    created_by  BIGINT,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    resolved_by BIGINT,
    resolved_at TIMESTAMPTZ,
    CONSTRAINT obstacles_pk PRIMARY KEY (id),
    CONSTRAINT obstacles_edge_fk FOREIGN KEY (edge_id) REFERENCES navigation_edges (id) ON DELETE CASCADE,
    CONSTRAINT obstacles_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT obstacles_resolved_by_fk FOREIGN KEY (resolved_by) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT obstacles_resolved_order_ck CHECK (resolved_at IS NULL OR resolved_at >= created_at),
    CONSTRAINT obstacles_resolver_ck CHECK (resolved_by IS NULL OR resolved_at IS NOT NULL)
);

CREATE UNIQUE INDEX obstacles_one_active_uq ON obstacles (edge_id) WHERE resolved_at IS NULL;
CREATE INDEX obstacles_edge_idx ON obstacles (edge_id);

-- DATABASE.md §8.2: rows are removed only by cascade from an edge delete.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
        EXECUTE 'REVOKE DELETE ON obstacles FROM nexus_app';
    END IF;
END
$$;
