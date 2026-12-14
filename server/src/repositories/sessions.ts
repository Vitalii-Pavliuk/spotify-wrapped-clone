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

export interface SessionUser {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  needsReauth: boolean;
}

export async function findUserBySession(sessionId: string): Promise<SessionUser | null> {
  const { rows } = await pool.query<{
    id: string;
    display_name: string | null;
    avatar_url: string | null;
    needs_reauth: boolean;
  }>(
    `SELECT u.id, u.display_name, u.avatar_url, sa.needs_reauth
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN spotify_accounts sa ON sa.user_id = u.id
     WHERE s.id = $1
       AND s.expires_at > NOW()`,
    [sessionId]
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    needsReauth: row.needs_reauth,
  };
}

export async function deleteSession(sessionId: string): Promise<void> {
  await pool.query("DELETE FROM sessions WHERE id = $1", [sessionId]);
}