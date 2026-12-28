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

export interface DayMinutes {
  date: string;
  minutes: number;
}

export interface HourPlays {
  hour: number;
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

export async function getMinutesByDay(
  userId: string,
  from: Date,
  to: Date,
  timeZone: string,
): Promise<DayMinutes[]> {
  const result = await pool.query<DayMinutes>(
    `WITH per_day AS (
  SELECT
    (p.played_at AT TIME ZONE $4)::date AS day,
    SUM(t.duration_ms) AS ms
  FROM plays p
  JOIN tracks t ON t.id = p.track_id
  WHERE p.user_id = $1
    AND p.played_at >= $2
    AND p.played_at < $3
  GROUP BY 1
)
SELECT
  to_char(d.day, 'YYYY-MM-DD') AS "date",
  ROUND(COALESCE(pd.ms, 0) / 60000.0)::int AS "minutes"
FROM generate_series(
  date_trunc('day', $2::timestamptz AT TIME ZONE $4),
  $3::timestamptz AT TIME ZONE $4 - interval '1 microsecond',
  interval '1 day'
) AS d(day)
LEFT JOIN per_day pd ON pd.day = d.day::date
ORDER BY d.day`,
    [userId, from, to, timeZone],
  );

  return result.rows;
}

export async function getPlaysByHour(
  userId: string,
  from: Date,
  to: Date,
  timeZone: string,
): Promise<HourPlays[]> {
  const result = await pool.query<HourPlays>(
    `WITH per_hour AS (
  SELECT
    EXTRACT(HOUR FROM p.played_at AT TIME ZONE $4)::int AS hour,
    COUNT(*)::int AS plays
  FROM plays p
  WHERE p.user_id = $1
    AND p.played_at >= $2
    AND p.played_at < $3
  GROUP BY 1
)
SELECT
  h.hour AS "hour",
  COALESCE(ph.plays, 0) AS "plays"
FROM generate_series(0, 23) AS h(hour)
LEFT JOIN per_hour ph ON ph.hour = h.hour
ORDER BY h.hour`,
    [userId, from, to, timeZone],
  );

  return result.rows;
}
