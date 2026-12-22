import { Router } from "express";
import { getOverviewTotals } from "../repositories/stats.js";
import type { SessionUser } from "../repositories/sessions.js";

const router = Router();

function parseDate(value: unknown): Date | null {
  if (typeof value !== "string") {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

router.get("/", async (req, res) => {
  const user = res.locals.user as SessionUser;

  const from = parseDate(req.query.from);
  const to = parseDate(req.query.to);

  if (!from || !to) {
    res
      .status(400)
      .json({ message: "from and to must be valid ISO dates" });
    return;
  }

  if (from.getTime() >= to.getTime()) {
    res.status(400).json({ message: "from must be earlier than to" });
    return;
  }

  const totals = await getOverviewTotals(user.id, from, to);

  res.json(totals);
});

export default router;
