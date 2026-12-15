CREATE TABLE artists (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spotify_id  TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE albums (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spotify_id  TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    image_url   TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tracks (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    spotify_id   TEXT NOT NULL UNIQUE,
    name         TEXT NOT NULL,
    album_id     BIGINT NOT NULL REFERENCES albums(id),
    duration_ms  INTEGER NOT NULL CHECK (duration_ms >= 0),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE track_artists (
    track_id   BIGINT NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    artist_id  BIGINT NOT NULL REFERENCES artists(id),
    position   SMALLINT NOT NULL,
    PRIMARY KEY (track_id, artist_id)
);

CREATE INDEX track_artists_artist_id_idx ON track_artists (artist_id);

CREATE TABLE plays (
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    track_id   BIGINT NOT NULL REFERENCES tracks(id),
    played_at  TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, played_at)
);

ALTER TABLE spotify_accounts ADD COLUMN last_synced_at TIMESTAMPTZ;
