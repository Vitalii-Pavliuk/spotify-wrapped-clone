CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    display_name  TEXT,
    avatar_url    TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE spotify_accounts (
    user_id                  BIGINT PRIMARY KEY
                             REFERENCES users(id) ON DELETE CASCADE,
    spotify_account_id       TEXT NOT NULL UNIQUE,
    spotify_user_id          TEXT NOT NULL,
    access_token             TEXT NOT NULL,
    access_token_expires_at  TIMESTAMPTZ NOT NULL,
    refresh_token            TEXT NOT NULL,
    scopes                   TEXT[] NOT NULL,
    authorized_at            TIMESTAMPTZ NOT NULL,
    needs_reauth             BOOLEAN NOT NULL DEFAULT FALSE,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);