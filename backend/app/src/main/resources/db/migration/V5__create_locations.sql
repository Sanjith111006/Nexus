-- DATABASE.md §4.6
CREATE TABLE locations (
    id           BIGINT GENERATED ALWAYS AS IDENTITY,
    floor_id     BIGINT       NOT NULL,
    node_id      BIGINT       NOT NULL,
    name         VARCHAR(120) NOT NULL,
    room_code    VARCHAR(20),
    type         VARCHAR(10)  NOT NULL,
    description  VARCHAR(500),
    rect_x_m     NUMERIC(8,2) NOT NULL,
    rect_y_m     NUMERIC(8,2) NOT NULL,
    rect_width_m NUMERIC(8,2) NOT NULL,
    rect_depth_m NUMERIC(8,2) NOT NULL,
    version      BIGINT       NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT locations_pk PRIMARY KEY (id),
    CONSTRAINT locations_floor_fk FOREIGN KEY (floor_id) REFERENCES floors (id) ON DELETE RESTRICT,
    CONSTRAINT locations_node_fk FOREIGN KEY (node_id, floor_id)
        REFERENCES navigation_nodes (id, floor_id) ON DELETE RESTRICT,
    CONSTRAINT locations_type_ck CHECK (type IN ('ROOM', 'LAB', 'OFFICE', 'CLASSROOM', 'RESTROOM', 'FACILITY', 'ENTRANCE', 'OTHER')),
    CONSTRAINT locations_rect_ck CHECK (rect_x_m >= 0 AND rect_y_m >= 0 AND rect_width_m > 0 AND rect_depth_m > 0),
    CONSTRAINT locations_floor_room_code_uq UNIQUE (floor_id, room_code),
    CONSTRAINT locations_name_not_blank_ck CHECK (length(trim(name)) > 0)
);

CREATE INDEX locations_floor_id_idx ON locations (floor_id);
CREATE INDEX locations_node_idx ON locations (node_id);
