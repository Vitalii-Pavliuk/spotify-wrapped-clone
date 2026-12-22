import { pool } from "../db/pool.js";

export interface OverviewTotals {
  plays: number;
  minutes: number;
  artists: number;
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
