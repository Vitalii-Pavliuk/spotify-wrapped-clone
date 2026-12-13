import { randomBytes } from "node:crypto";
import { pool } from "../db/pool.js";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function createSession(
  userId: string
): Promise<{ id: string; expiresAt: Date }> {
  const id = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await pool.query(
    "INSERT INTO sessions (id, user_id, expires_at) VALUES ($1, $2, $3)",
    [id, userId, expiresAt]
  );

  return { id, expiresAt };
}