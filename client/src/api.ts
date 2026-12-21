export interface User {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  needsReauth: boolean;
}
export interface HistoryItem {
  playedAt: string;
  trackId: string;
  trackName: string;
  durationMs: number;
  albumName: string;
  imageUrl: string | null;
  artists: string[];
}

export interface HistoryResponse {
  items: HistoryItem[];
  nextBefore: string | null;
}

export async function getHistory(before: string | null):Promise<HistoryResponse> {
  const params = new URLSearchParams()
    if(before !== null) {
    params.set("before", before)
  }
  const response = await fetch(`/api/history?${params}`);
  
  if (!response.ok) {
    throw new Error(`Failed to load history: ${response.status}`);
  }

  const body = (await response.json()) as HistoryResponse ;
  return body;
}


async function getUser(): Promise<User | null> {
  const response = await fetch("/api/auth/me");

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Failed to load user: ${response.status}`);
  }

  const body = (await response.json()) as { user: User };
  return body.user;
}

export default getUser;
