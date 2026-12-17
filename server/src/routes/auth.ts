
import { Router } from "express";
import { randomBytes } from "node:crypto";
import { exchangeCodeForTokens, getCurrentUserProfile } from "../services/spotify.js";
import { saveSpotifyConnection } from "../repositories/spotifyAccounts.js";
import { createSession, deleteSession } from "../repositories/sessions.js";
import { requireAuth } from "../middleware/requireAuth.js";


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

  authUrl.searchParams.set("show_dialog", "true");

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
    const tokens = await exchangeCodeForTokens(code, REDIRECT_URI); 
    const profile = await getCurrentUserProfile(tokens.access_token); 
    const userId = await saveSpotifyConnection(profile, tokens);    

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

router.get("/me", requireAuth, (_req, res) => {
  res.json({ user: res.locals.user });
});

router.post("/logout", async (req, res) => {
  const sessionId: string | undefined = req.cookies?.session_id;

  try {
    if (sessionId) {
      await deleteSession(sessionId);
    }
    res.clearCookie("session_id", { path: "/" });
    res.status(204).end();
  } catch (error) {
    console.error("Failed to log out:", error);
    res.status(500).json({ message: "Internal server error" });
  }
});


export default router;
