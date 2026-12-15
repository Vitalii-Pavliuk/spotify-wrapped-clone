
import { Router } from "express";
import { randomBytes } from "node:crypto";
import { exchangeCodeForTokens, getCurrentUserProfile } from "../services/spotify.js";
import { saveSpotifyConnection } from "../repositories/spotifyAccounts.js";
import { createSession, deleteSession, findUserBySession } from "../repositories/sessions.js";


const router = Router();

const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI;

const SCOPES = [
  "user-read-private",
  "user-top-read",
  "user-read-recently-played",
  "user-library-read",
];

router.get("/login", (_req, res) => {
  if (!CLIENT_ID || !REDIRECT_URI) {
    res.status(500).json({
      message: "Spotify environment variables are missing",
    });
    return;
  }


  const state = randomBytes(32).toString("hex");

  res.cookie("spotify_oauth_state", state, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    maxAge: 10 * 60 * 1000,
    path: "/api/auth",
  });

  const authUrl = new URL(
    "https://accounts.spotify.com/authorize"
  );

  authUrl.searchParams.set("client_id", CLIENT_ID);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("scope", SCOPES.join(" "));
  authUrl.searchParams.set("state", state);

  authUrl.searchParams.set("show_dialog", "true"); // тимчаово

  res.redirect(authUrl.toString());
});

router.get("/callback", async (req, res) => {
  const { code, state, error } = req.query;
  const storedState: string | undefined = req.cookies?.spotify_oauth_state;
  const previousSessionId: string | undefined = req.cookies?.session_id;

  res.clearCookie("spotify_oauth_state", { path: "/api/auth" });

  if (typeof state !== "string" || !storedState || state !== storedState) {
    res.status(400).json({ message: "Invalid OAuth state" });
    return;
  }

  if (typeof error === "string") {
    res.status(400).json({ message: "Spotify authorization was denied", error });
    return;
  }

  if (typeof code !== "string") {
    res.status(400).json({ message: "Authorization code is missing" });
    return;
  }

  if (!REDIRECT_URI) {
    res.status(500).json({ message: "Spotify environment variables are missing" });
    return;
  }
  try {
    const tokens = await exchangeCodeForTokens(code, REDIRECT_URI);   // 6–7: code → токени
    const profile = await getCurrentUserProfile(tokens.access_token); // 8–9: профіль
    const userId = await saveSpotifyConnection(profile, tokens);      // запис у БД

    // Стара сесія цього браузера більше не потрібна: видаляємо її до створення нової,
    // щоб у разі помилки не лишилося сесії, про яку браузер не знає.
    if (previousSessionId) {
      await deleteSession(previousSessionId);
    }

    const session = await createSession(userId);                      // наша сесія

    res.cookie("session_id", session.id, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
      expires: session.expiresAt,
    });

    res.json({
      message: "Spotify connected",
      userId,
      profile: {
        accountId: profile.account_id ?? null,
        displayName: profile.display_name,
      },
    });
  } catch (error) {
    console.error("Spotify OAuth callback failed:", error);
    res.status(502).json({ message: "Failed to connect Spotify account" });
  }
});

router.get("/me", async (req, res) => {
  const sessionId: string | undefined = req.cookies?.session_id;

  if (!sessionId) {
    res.status(401).json({ message: "Not authenticated" });
    return;
  }

  try {
    const user = await findUserBySession(sessionId);

    if (!user) {
      res.clearCookie("session_id", { path: "/" });
      res.status(401).json({ message: "Not authenticated" });
      return;
    }

    res.json({ user });
  } catch (error) {
    console.error("Failed to load current user:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/logout", async (req, res) => {
  const sessionId: string | undefined = req.cookies?.session_id;

  try {
    if (sessionId) {
      await deleteSession(sessionId);
    }

    // Cookie прибираємо лише після видалення сесії з БД: інакше при помилці
    // браузер втратить id і не зможе повторити logout.
    res.clearCookie("session_id", { path: "/" });
    res.status(204).end();
  } catch (error) {
    console.error("Failed to log out:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});


export default router;
