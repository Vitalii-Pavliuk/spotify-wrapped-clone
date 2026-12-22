import { getOverviewTotals } from "../repositories/stats.js";
import { pool } from "../db/pool.js";

const userId = "2";
const from = new Date("2026-12-10T00:00:00Z")
const to = new Date("2026-12-15T00:00:00Z")

  const totals = await getOverviewTotals(userId, from, to);
  console.log( totals, typeof totals.plays, typeof totals.minutes, typeof totals.artists);

await pool.end();