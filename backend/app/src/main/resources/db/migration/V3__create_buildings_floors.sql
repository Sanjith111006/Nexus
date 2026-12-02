-- DATABASE.md §4.2, §4.3
CREATE TABLE buildings (
    id          BIGINT GENERATED ALWAYS AS IDENTITY,
    name        VARCHAR(120) NOT NULL,
    description VARCHAR(500),
    address     VARCHAR(250),
    version     BIGINT       NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT buildings_pk PRIMARY KEY (id),
    CONSTRAINT buildings_name_not_blank_ck CHECK (length(trim(name)) > 0)
);

CREATE UNIQUE INDEX buildings_name_lower_uq ON buildings (lower(name));

CREATE TABLE floors (
    id          BIGINT GENERATED ALWAYS AS IDENTITY,
    building_id BIGINT       NOT NULL,
    level       SMALLINT     NOT NULL,
    name        VARCHAR(60)  NOT NULL,
    short_label VARCHAR(3)   NOT NULL,
    elevation_m NUMERIC(8,2) NOT NULL,
    width_m     NUMERIC(8,2) NOT NULL,
    depth_m     NUMERIC(8,2) NOT NULL,
    version     BIGINT       NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT floors_pk PRIMARY KEY (id),
    CONSTRAINT floors_building_fk FOREIGN KEY (building_id) REFERENCES buildings (id) ON DELETE RESTRICT,
    CONSTRAINT floors_building_level_uq UNIQUE (building_id, level),
    CONSTRAINT floors_building_label_uq UNIQUE (building_id, short_label),
    CONSTRAINT floors_id_building_uq UNIQUE (id, building_id),
    CONSTRAINT floors_level_ck CHECK (level BETWEEN -10 AND 200),
    CONSTRAINT floors_size_ck CHECK (width_m > 0 AND depth_m > 0),
    CONSTRAINT floors_name_not_blank_ck CHECK (length(trim(name)) > 0),
    CONSTRAINT floors_short_label_not_blank_ck CHECK (length(trim(short_label)) > 0)
);
