import type { RequestHandler } from "express";
import { createAccessTokens } from "./access-tokens";
import { User } from "./user";

export function requireAccount(secret?: string): RequestHandler {
  const tokens = secret && createAccessTokens(secret);
  return async (req, res, next) => {
    const bearer = req.get("authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
    const id = bearer && tokens ? tokens.verify(bearer) : null;
    const account = id ? await User.findById(id) : null;

    if (!account) {
      res.status(401).json({ error: { code: "AUTH_REQUIRED", message: "Sign in to continue." } });
      return;
    }
    res.locals.account = { id: account.id, role: account.role };
    next();
  };
}

export const requireAdmin: RequestHandler = (_req, res, next) => {
  if (res.locals.account?.role !== "admin") {
    res.status(403).json({ error: { code: "ADMIN_REQUIRED", message: "Administrator access is required." } });
    return;
  }
  next();
};
