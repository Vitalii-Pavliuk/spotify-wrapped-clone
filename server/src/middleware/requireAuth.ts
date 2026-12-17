import type { NextFunction, Request, Response } from "express";
import { findUserBySession } from "../repositories/sessions.js";

export const requireAuth = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const sessionId: string | undefined = req.cookies?.session_id;

  if (!sessionId) {
    res.status(401).json({
      message: "Not authenticated",
    });
    return;
  }

  try {
    const user = await findUserBySession(sessionId);

    if (!user) {
      res.clearCookie("session_id", { path: "/" });

      res.status(401).json({
        message: "Not authenticated",
      });
      return;
    }

    // Передаємо користувача маршруту, щоб він не шукав сесію вдруге.
    res.locals.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
