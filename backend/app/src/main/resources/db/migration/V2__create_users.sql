-- DATABASE.md §4.1
CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(254) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    role          VARCHAR(10)  NOT NULL DEFAULT 'USER',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT users_pk PRIMARY KEY (id),
    CONSTRAINT users_name_not_blank_ck CHECK (length(trim(name)) > 0),
    CONSTRAINT users_email_format_ck CHECK (email LIKE '%_@_%'),
    CONSTRAINT users_role_ck CHECK (role IN ('USER', 'ADMIN')),
    CONSTRAINT users_password_hash_ck CHECK (password_hash LIKE '$2%')
);

CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email));
