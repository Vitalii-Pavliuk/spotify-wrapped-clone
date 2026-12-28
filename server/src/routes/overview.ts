import { Router } from "express";
import {
  getOverviewTotals,
  getTopArtists,
  getTopTracks,
} from "../repositories/stats.js";
import type { SessionUser } from "../repositories/sessions.js";

const router = Router();
const TOP_LIMIT = 5;
const INVALID_PERIOD_MESSAGE =
  "from and to must be valid ISO dates, from earlier than to";

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string") {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parsePeriod(
  fromValue: unknown,
  toValue: unknown,
): { from: Date; to: Date } | null {
  const from = parseDate(fromValue);
  const to = parseDate(toValue);

  if (!from || !to) {
    return null;
  }

  if (from.getTime() >= to.getTime()) {
    return null;
  }

  return { from, to };
}

router.get("/", async (req, res) => {
  const user = res.locals.user as SessionUser;

  const period = parsePeriod(req.query.from, req.query.to);
  if (!period) {
    res.status(400).json({ message: INVALID_PERIOD_MESSAGE });
    return;
  }

  const totals = await getOverviewTotals(user.id, period.from, period.to);

  res.json(totals);
});

router.get("/tops", async (req, res) => {
  const user = res.locals.user as SessionUser;

  const period = parsePeriod(req.query.from, req.query.to);
  if (!period) {
    res.status(400).json({ message: INVALID_PERIOD_MESSAGE });
    return;
  }

  const [artists, tracks] = await Promise.all([
    getTopArtists(user.id, period.from, period.to, TOP_LIMIT),
    getTopTracks(user.id, period.from, period.to, TOP_LIMIT),
  ]);

  res.json({ artists, tracks });
});

export default router;
