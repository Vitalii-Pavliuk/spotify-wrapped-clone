import { pool } from "../db/pool.js";
import type {
  SpotifyProfile,
  SpotifyTokenResponse,
} from "../services/spotify.js";

export async function saveSpotifyConnection(
  profile: SpotifyProfile,
  tokens: SpotifyTokenResponse,
): Promise<string> {
  if (!profile.account_id) {
    throw new Error("Spotify profile has no account_id");
  }

  const avatarUrl = profile.images[0]?.url ?? null;
  const scopes = tokens.scope.split(" ");
  const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query<{ user_id: string }>(
      "SELECT user_id FROM spotify_accounts WHERE spotify_account_id = $1",
      [profile.account_id],
    );
    const existingAccount = existing.rows[0];

    let userId: string;

    if (existingAccount) {
      userId = existingAccount.user_id;

      await client.query(
        `UPDATE users
         SET display_name = $1, avatar_url = $2, updated_at = NOW()
         WHERE id = $3`,
        [profile.display_name, avatarUrl, userId],
      );

      await client.query(
        `UPDATE spotify_accounts
         SET spotify_user_id = $1,
             access_token = $2,
             access_token_expires_at = $3,
             refresh_token = $4,
             scopes = $5,
             authorized_at = NOW(),
             needs_reauth = FALSE,
             updated_at = NOW()
         WHERE user_id = $6`,
        [
          profile.id,
          tokens.access_token,
          expiresAt,
          tokens.refresh_token,
          scopes,
          userId,
        ],
      );
    } else {
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO users (display_name, avatar_url)
         VALUES ($1, $2)
         RETURNING id`,
        [profile.display_name, avatarUrl],
      );
      const newUser = inserted.rows[0];

      if (!newUser) {
        throw new Error("Failed to create user");
      }

      userId = newUser.id;

      await client.query(
        `INSERT INTO spotify_accounts (
           user_id, spotify_account_id, spotify_user_id,
           access_token, access_token_expires_at, refresh_token,
           scopes, authorized_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          userId,
          profile.account_id,
          profile.id,
          tokens.access_token,
          expiresAt,
          tokens.refresh_token,
          scopes,
        ],
      );
    }

    await client.query("COMMIT");
    return userId;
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

export interface StoredSpotifyTokens {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  needsReauth: boolean;
}

export async function findSpotifyTokens(
  userId: string,
): Promise<StoredSpotifyTokens | null> {
  const { rows } = await pool.query<{
    access_token: string;
    access_token_expires_at: Date;
    refresh_token: string;
    needs_reauth: boolean;
  }>(
    `SELECT access_token, access_token_expires_at, refresh_token, needs_reauth
     FROM spotify_accounts
     WHERE user_id = $1`,
    [userId],
  );

  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    accessToken: row.access_token,
    accessTokenExpiresAt: row.access_token_expires_at,
    refreshToken: row.refresh_token,
    needsReauth: row.needs_reauth,
  };
}

export async function updateAccessToken(
  userId: string,
  accessToken: string,
  expiresAt: Date,
  refreshToken: string | null,
): Promise<void> {
  // Новий refresh token приходить не завжди: якщо його немає, COALESCE лишає старий.
  await pool.query(
    `UPDATE spotify_accounts
     SET access_token = $2,
         access_token_expires_at = $3,
         refresh_token = COALESCE($4, refresh_token),
         updated_at = NOW()
     WHERE user_id = $1`,
    [userId, accessToken, expiresAt, refreshToken],
  );
}

export async function markNeedsReauth(userId: string): Promise<void> {
  await pool.query(
    `UPDATE spotify_accounts
     SET needs_reauth = TRUE, updated_at = NOW()
     WHERE user_id = $1`,
    [userId],
  );
}

export async function findAccountsDueForSync(
  intervalMinutes: number,
): Promise<string[]> {
  const { rows } = await pool.query<{
    user_id: string;
  }>(
    `SELECT user_id 
     FROM spotify_accounts 
     WHERE needs_reauth = FALSE 
     AND (last_synced_at IS NULL OR last_synced_at < NOW() - make_interval(mins => $1));`,
    [intervalMinutes],
  );

  return rows.map((row) => row.user_id);
}
