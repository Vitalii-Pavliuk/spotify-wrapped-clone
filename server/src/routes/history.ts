import { Router } from "express";
import { findPlays } from "../repositories/plays.js";
import type { SessionUser } from "../repositories/sessions.js";

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const router = Router();

router.get("/", async (req, res) => {
  const user = res.locals.user as SessionUser;

  const limit = Number(req.query.limit ?? DEFAULT_LIMIT);

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    res
      .status(400)
      .json({ message: `limit must be an integer from 1 to ${MAX_LIMIT}` });
    return;
  }

  const before =
    req.query.before === undefined ? null : new Date(String(req.query.before));

  if (before && Number.isNaN(before.getTime())) {
    res.status(400).json({ message: "before must be a valid date" });
    return;
  }

  const rows = await findPlays(user.id, limit + 1, before);
  const items = rows.slice(0, limit);
  const hasMore = rows.length > limit;

  res.json({
    items,
    nextBefore: hasMore ? (items.at(-1)?.playedAt ?? null) : null,
  });
});

export default router;
