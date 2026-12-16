const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API_BASE_URL = "https://api.spotify.com/v1";

export interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  scope: string;
  expires_in: number;
  refresh_token: string;
}

export type SpotifyRefreshResponse = Omit<
  SpotifyTokenResponse,
  "refresh_token"
> & {
  refresh_token?: string;
};

export interface SpotifyProfile {
  id: string;
  account_id?: string;
  display_name: string | null;
  images: { url: string; height: number | null; width: number | null }[];
  external_urls: { spotify: string };
}

export interface SpotifyPlayHistoryItem {
  played_at: string;
  track: {
    id: string | null;
    name: string;
    duration_ms: number;
    artists: { id: string | null; name: string }[];
    album: {
      id: string | null;
      name: string;
      images: { url: string }[];
    };
  };
}

export class SpotifyReauthRequiredError extends Error {
  constructor(message = "Spotify authorization must be renewed") {
    super(message);
    this.name = "SpotifyReauthRequiredError";
  }
}

export class SpotifyRateLimitError extends Error {
  constructor(message = "Too many requests to Spotify") {
    super(message);
    this.name = "SpotifyRateLimitError";
  }
}

function isInvalidGrant(text: string): boolean {
  try {
    const body = JSON.parse(text) as { error?: string };
    return body.error === "invalid_grant";
  } catch {
    return false;
  }
}

function getClientCredentials() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Spotify client credentials are not set");
  }

  return { clientId, clientSecret };
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string,
): Promise<SpotifyTokenResponse> {
  const { clientId, clientSecret } = getClientCredentials();
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64",
  );

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `Spotify token request failed: ${response.status} ${details}`,
    );
  }

  return (await response.json()) as SpotifyTokenResponse;
}

export async function getCurrentUserProfile(
  accessToken: string,
): Promise<SpotifyProfile> {
  const response = await fetch(`${API_BASE_URL}/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `Spotify profile request failed: ${response.status} ${details}`,
    );
  }

  return (await response.json()) as SpotifyProfile;
}

export async function refreshAccessToken(
  refreshToken: string,
): Promise<SpotifyRefreshResponse> {
  const { clientId, clientSecret } = getClientCredentials();
  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64",
  );

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    const details = await response.text();

    if (isInvalidGrant(details)) {
      throw new SpotifyReauthRequiredError();
    }
    throw new Error(
      `Spotify token refresh failed: ${response.status} ${details}`,
    );
  }

  return (await response.json()) as SpotifyRefreshResponse;
}

export async function getRecentlyPlayed(
  accessToken: string,
): Promise<SpotifyPlayHistoryItem[]> {
  const response = await fetch(
    `${API_BASE_URL}/me/player/recently-played?limit=50`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!response.ok) {
    const details = await response.text();

    if (response.status === 429) {
      throw new SpotifyRateLimitError(
        `Spotify rate limit exceeded: 429 ${details}`,
      );
    }
    throw new Error(
      `Spotify recently played request failed: ${response.status} ${details}`,
    );
  }

  // Spotify повертає об'єкт-обгортку, а самі прослуховування лежать у полі items.
  const body = (await response.json()) as { items: SpotifyPlayHistoryItem[] };
  return body.items;
}
