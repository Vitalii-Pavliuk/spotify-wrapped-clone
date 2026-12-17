import { pool } from "../db/pool.js";
import type { SpotifyPlayHistoryItem } from "../services/spotify.js";

export async function saveRecentPlays(
  userId: string,
  items: SpotifyPlayHistoryItem[],
): Promise<number> {
  const client = await pool.connect();
  let added = 0;

  try {
    await client.query("BEGIN");

    for (const { played_at, track } of items) {
      if (!track.id || !track.album.id) continue;

      const album = await client.query<{ id: string }>(
        `INSERT INTO albums (spotify_id, name, image_url)
         VALUES ($1, $2, $3)
         ON CONFLICT (spotify_id)
         DO UPDATE SET name = EXCLUDED.name,
                       image_url = EXCLUDED.image_url,
                       updated_at = NOW()
         RETURNING id`,
        [track.album.id, track.album.name, track.album.images[0]?.url ?? null],
      );
      const albumId = album.rows[0]?.id;

      if (!albumId) {
        throw new Error("Failed to save album");
      }

      const song = await client.query<{ id: string }>(
        `INSERT INTO tracks (spotify_id, name, duration_ms, album_id)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (spotify_id)
         DO UPDATE SET name = EXCLUDED.name,
                       duration_ms = EXCLUDED.duration_ms,
                       album_id = EXCLUDED.album_id,
                       updated_at = NOW()
         RETURNING id`,
        [track.id, track.name, track.duration_ms, albumId],
      );
      const trackId = song.rows[0]?.id;

      if (!trackId) {
        throw new Error("Failed to save track");
      }

      for (const [position, artist] of track.artists.entries()) {
        if (!artist.id) continue;

        const savedArtist = await client.query<{ id: string }>(
          `INSERT INTO artists (spotify_id, name)
           VALUES ($1, $2)
           ON CONFLICT (spotify_id)
           DO UPDATE SET name = EXCLUDED.name,
                         updated_at = NOW()
           RETURNING id`,
          [artist.id, artist.name],
        );
        const artistId = savedArtist.rows[0]?.id;

        if (!artistId) {
          throw new Error("Failed to save artist");
        }

        await client.query(
          `INSERT INTO track_artists (track_id, artist_id, position)
           VALUES ($1, $2, $3)
           ON CONFLICT (track_id, artist_id) DO NOTHING`,
          [trackId, artistId, position],
        );
      }

      const play = await client.query(
        `INSERT INTO plays (user_id, track_id, played_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_id, played_at) DO NOTHING`,
        [userId, trackId, played_at],
      );
      added += play.rowCount ?? 0;
    }

    await client.query(
      `UPDATE spotify_accounts
       SET last_synced_at = NOW()
       WHERE user_id = $1`,
      [userId],
    );

    await client.query("COMMIT");
    return added;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Rollback failed:", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

export interface HistoryItem {
  playedAt: Date;
  trackId: string;
  trackName: string;
  durationMs: number;
  albumName: string;
  imageUrl: string | null;
  artists: string[];
}

export async function findPlays(
  userId: string,
  limit: number,
  before: Date | null,
): Promise<HistoryItem[]> {
  const result = await pool.query<HistoryItem>(
    `
    SELECT
      p.played_at AS "playedAt",
      t.spotify_id AS "trackId",
      t.name AS "trackName",
      t.duration_ms AS "durationMs",
      al.name AS "albumName",
      al.image_url AS "imageUrl",

      COALESCE((
        SELECT json_agg(a.name ORDER BY ta.position)
        FROM track_artists ta
        JOIN artists a ON a.id = ta.artist_id
        WHERE ta.track_id = t.id
      ), '[]') AS artists

    FROM plays p
    JOIN tracks t ON t.id = p.track_id
    JOIN albums al ON al.id = t.album_id

    WHERE p.user_id = $1
      AND ($2::timestamptz IS NULL OR p.played_at < $2)

    ORDER BY p.played_at DESC
    LIMIT $3
    `,
    [userId, before, limit]
  );

  return result.rows;
}
