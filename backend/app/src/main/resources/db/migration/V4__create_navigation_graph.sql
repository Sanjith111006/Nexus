-- DATABASE.md §4.4, §4.5, §5.2, §6.2
CREATE TABLE navigation_nodes (
    id          BIGINT GENERATED ALWAYS AS IDENTITY,
    building_id BIGINT       NOT NULL,
    floor_id    BIGINT       NOT NULL,
    code        VARCHAR(40)  NOT NULL,
    name        VARCHAR(120),
    type        VARCHAR(12)  NOT NULL,
    x_m         NUMERIC(8,2) NOT NULL,
    y_m         NUMERIC(8,2) NOT NULL,
    selectable  BOOLEAN      NOT NULL DEFAULT false,
    version     BIGINT       NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT navigation_nodes_pk PRIMARY KEY (id),
    CONSTRAINT nodes_floor_fk FOREIGN KEY (floor_id, building_id)
        REFERENCES floors (id, building_id) ON DELETE RESTRICT,
    CONSTRAINT nodes_building_code_uq UNIQUE (building_id, code),
    CONSTRAINT nodes_id_building_uq UNIQUE (id, building_id),
    CONSTRAINT nodes_id_floor_uq UNIQUE (id, floor_id),
    CONSTRAINT nodes_type_ck CHECK (type IN ('ENTRANCE', 'JUNCTION', 'CORRIDOR', 'ROOM_DOOR', 'STAIRS', 'ELEVATOR')),
    CONSTRAINT nodes_code_format_ck CHECK (code ~ '^[A-Z0-9_]{2,40}$'),
    CONSTRAINT nodes_coords_ck CHECK (x_m >= 0 AND y_m >= 0)
);

CREATE INDEX nodes_floor_idx ON navigation_nodes (floor_id);

CREATE TABLE navigation_edges (
    id             BIGINT GENERATED ALWAYS AS IDENTITY,
    building_id    BIGINT       NOT NULL,
    source_node_id BIGINT       NOT NULL,
    target_node_id BIGINT       NOT NULL,
    type           VARCHAR(10)  NOT NULL,
    label          VARCHAR(80),
    distance_m     NUMERIC(8,2) NOT NULL,
    bidirectional  BOOLEAN      NOT NULL DEFAULT true,
    accessible     BOOLEAN      NOT NULL DEFAULT true,
    available      BOOLEAN      NOT NULL DEFAULT true,
    blocked        BOOLEAN      NOT NULL DEFAULT false,
    version        BIGINT       NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT navigation_edges_pk PRIMARY KEY (id),
    CONSTRAINT edges_source_fk FOREIGN KEY (source_node_id, building_id)
        REFERENCES navigation_nodes (id, building_id) ON DELETE RESTRICT,
    CONSTRAINT edges_target_fk FOREIGN KEY (target_node_id, building_id)
        REFERENCES navigation_nodes (id, building_id) ON DELETE RESTRICT,
    CONSTRAINT edges_no_self_loop_ck CHECK (source_node_id <> target_node_id),
    CONSTRAINT edges_distance_ck CHECK (distance_m > 0),
    CONSTRAINT edges_type_ck CHECK (type IN ('CORRIDOR', 'DOOR', 'STAIRS', 'ELEVATOR')),
    CONSTRAINT edges_stairs_inaccessible_ck CHECK (NOT (type = 'STAIRS' AND accessible)),
    CONSTRAINT edges_available_only_elevator_ck CHECK (type = 'ELEVATOR' OR available)
);

CREATE UNIQUE INDEX edges_pair_uq ON navigation_edges
    (building_id, LEAST(source_node_id, target_node_id), GREATEST(source_node_id, target_node_id));
CREATE INDEX edges_source_idx ON navigation_edges (source_node_id);
CREATE INDEX edges_target_idx ON navigation_edges (target_node_id);
