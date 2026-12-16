import { pool } from "../db/pool.js";
import { syncRecentPlays } from "../services/historySync.js";

try {
  console.log("Нових прослуховувань:", await syncRecentPlays("1"));
} finally {
  await pool.end();
}