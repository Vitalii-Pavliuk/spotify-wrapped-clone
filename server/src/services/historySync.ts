import { saveRecentPlays } from "../repositories/plays.js";
import { getRecentlyPlayed } from "./spotify.js";
import { getValidAccessToken } from "./spotifyTokens.js";

export async function syncRecentPlays(userId: string): Promise<number> {
  const accessToken = await getValidAccessToken(userId);
  const items = await getRecentlyPlayed(accessToken);

  return saveRecentPlays(userId, items);
}
