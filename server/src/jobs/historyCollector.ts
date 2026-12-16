import { findAccountsDueForSync } from "../repositories/spotifyAccounts.js";
import { syncRecentPlays } from "../services/historySync.js";
import { SpotifyRateLimitError } from "../services/spotify.js";

const SYNC_INTERVAL_MINUTES = 30; // як часто оновлювати одного користувача
const TICK_MS = 5 * 60 * 1000; // як часто перевіряти, кому пора

async function syncDueAccounts(): Promise<void> {
  const userIds = await findAccountsDueForSync(SYNC_INTERVAL_MINUTES);

  for (const userId of userIds) {
    try {
      const added = await syncRecentPlays(userId);
      console.log(`[collector] user ${userId}: ${added} new plays`);
    } catch (error) {
      console.error(`[collector] user ${userId} failed:`, error);

      // Ліміт спільний на весь застосунок: решта користувачів отримала б те саме.
      if (error instanceof SpotifyRateLimitError) {
        break;
      }
    }
  }
}

async function tick(): Promise<void> {
  try {
    await syncDueAccounts();
  } catch (error) {
    console.error("[collector] tick failed:", error);
  } finally {
    setTimeout(tick, TICK_MS);
  }
}

export function startHistoryCollector(): void {
  void tick();
}
