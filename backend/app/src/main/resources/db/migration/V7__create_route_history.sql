-- DATABASE.md §4.8. Source/destination have no FK on purpose (history must not block node deletes).
CREATE TABLE route_history (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY,
    building_id           BIGINT       NOT NULL,
    user_id               BIGINT,
    source_node_id        BIGINT       NOT NULL,
    destination_node_id   BIGINT       NOT NULL,
    path_node_ids         BIGINT[]     NOT NULL,
    algorithm             VARCHAR(10)  NOT NULL,
    wheelchair_accessible BOOLEAN      NOT NULL,
    avoid_stairs          BOOLEAN      NOT NULL,
    prefer_elevator       BOOLEAN      NOT NULL,
    distance_m            NUMERIC(8,2) NOT NULL,
    estimated_time_s      INTEGER      NOT NULL,
    execution_time_us     INTEGER      NOT NULL,
    was_reroute           BOOLEAN      NOT NULL DEFAULT false,
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT route_history_pk PRIMARY KEY (id),
    CONSTRAINT history_building_fk FOREIGN KEY (building_id) REFERENCES buildings (id) ON DELETE CASCADE,
    CONSTRAINT history_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT history_algorithm_ck CHECK (algorithm IN ('DIJKSTRA', 'ASTAR')),
    CONSTRAINT history_path_ck CHECK (cardinality(path_node_ids) >= 1),
    CONSTRAINT history_values_ck CHECK (distance_m >= 0 AND estimated_time_s >= 0 AND execution_time_us >= 0)
);

CREATE INDEX history_created_at_idx ON route_history (created_at);

-- DATABASE.md §8.2: history is append-only for the runtime role.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
        EXECUTE 'REVOKE UPDATE ON route_history FROM nexus_app';
    END IF;
END
$$;
