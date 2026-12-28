import { pool } from "../db/pool.js";

export interface OverviewTotals {
  plays: number;
  minutes: number;
  artists: number;
}
export interface TopArtist {
  id: string;
  name: string;
  plays: number;
}

export interface TopTrack {
  id: string;
  name: string;
  imageUrl: string | null;
  artists: string[];
  plays: number;
}
export async function getOverviewTotals(
  userId: string,
  from: Date,
  to: Date,
): Promise<OverviewTotals> {
  const result = await pool.query<OverviewTotals>(
    `SELECT
  COUNT(*)::int AS "plays",
  ROUND(COALESCE(SUM(t.duration_ms), 0) / 60000.0)::int AS "minutes",
  (
    SELECT COUNT(DISTINCT ta.artist_id)::int
    FROM plays p2
    JOIN track_artists ta ON ta.track_id = p2.track_id
    WHERE p2.user_id = $1
      AND p2.played_at >= $2
      AND p2.played_at < $3
  ) AS "artists"
FROM plays p
JOIN tracks t ON t.id = p.track_id
WHERE p.user_id = $1
  AND p.played_at >= $2
  AND p.played_at < $3`,
    [userId, from, to],
  );
  const totals = result.rows[0];

  if (!totals) {
    throw new Error("Overview query returned no rows");
  }

  return totals;
}

export async function getTopArtists(
  userId: string,
  from: Date,
  to: Date,
  limit: number,
): Promise<TopArtist[]> {
  const result = await pool.query<TopArtist>(
    `SELECT
  a.spotify_id AS "id",
  a.name AS "name",
  COUNT(*)::int AS "plays"
FROM plays p
JOIN track_artists ta ON ta.track_id = p.track_id
JOIN artists a ON a.id = ta.artist_id
WHERE p.user_id = $1
  AND p.played_at >= $2
  AND p.played_at < $3
GROUP BY a.id
ORDER BY "plays" DESC, MAX(p.played_at) DESC
LIMIT $4`,
    [userId, from, to, limit],
  );

  return result.rows;
}

export async function getTopTracks(
  userId: string,
  from: Date,
  to: Date,
  limit: number,
): Promise<TopTrack[]> {
  const result = await pool.query<TopTrack>(
    `SELECT
  t.spotify_id AS "id",
  t.name AS "name",
  al.image_url AS "imageUrl",
  COALESCE((
    SELECT json_agg(a.name ORDER BY ta.position)
    FROM track_artists ta
    JOIN artists a ON a.id = ta.artist_id
    WHERE ta.track_id = t.id
  ), '[]') AS "artists",
  COUNT(*)::int AS "plays"
FROM plays p
JOIN tracks t ON t.id = p.track_id
JOIN albums al ON al.id = t.album_id
WHERE p.user_id = $1
  AND p.played_at >= $2
  AND p.played_at < $3
GROUP BY t.id, al.id
ORDER BY "plays" DESC, MAX(p.played_at) DESC
LIMIT $4`,
    [userId, from, to, limit],
  );

  return result.rows;
}
