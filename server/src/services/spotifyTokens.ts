import {
  findSpotifyTokens,
  markNeedsReauth,
  updateAccessToken,
} from "../repositories/spotifyAccounts.js";
import { refreshAccessToken, SpotifyReauthRequiredError } from "./spotify.js";

const EXPIRY_MARGIN_MS = 60_000;

export async function getValidAccessToken(userId: string): Promise<string> {
  const tokens = await findSpotifyTokens(userId);

  if (!tokens) {
    throw new Error(`User ${userId} has no Spotify account`);
  }

  if (tokens.needsReauth) {
    throw new SpotifyReauthRequiredError();
  }

  if (tokens.accessTokenExpiresAt.getTime() - EXPIRY_MARGIN_MS > Date.now()) {
    return tokens.accessToken;
  }
  const requestedAt = Date.now();

  try {
    const response = await refreshAccessToken(tokens.refreshToken);
    const expiresAt = new Date(requestedAt + response.expires_in * 1000);

    await updateAccessToken(
      userId,
      response.access_token,
      expiresAt,
      response.refresh_token ?? null,
    );
    return response.access_token;
  } catch (error) {
    if (error instanceof SpotifyReauthRequiredError) {
      await markNeedsReauth(userId);
    }

    throw error;
  }
}
