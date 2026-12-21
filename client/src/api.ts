export interface User {
  id: string;
  displayName: string | null;
  avatarUrl: string | null;
  needsReauth: boolean;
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
