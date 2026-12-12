import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { authRouter } from "./auth-router";
import { createLoginRouter } from "./login-router";
import { createEventsRouter } from "./events-router";
import { createBookingsRouter } from "./bookings-router";
import { ApiError } from "./api-error";

const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  if (error.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "Request body must contain valid JSON." } });
    return;
  }

  if (error.type === "entity.too.large") {
    res.status(413).json({ error: { code: "BODY_TOO_LARGE", message: "Request body is too large." } });
    return;
  }

  console.error("Unexpected API error", error.name);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } });
};

export function createApp(options: {
  clientOrigin?: string;
  jwtSecret?: string;
  ensureDatabase?: () => Promise<void>;
} = {}, app = express()) {
  app.disable("x-powered-by");
  app.use(helmet());
  if (options.clientOrigin) app.use(cors({ origin: options.clientOrigin }));
  app.use(express.json({ limit: "32kb" }));
  const { ensureDatabase } = options;
  if (ensureDatabase) {
    app.use("/api", async (_req, _res, next) => {
      try {
        await ensureDatabase();
      } catch {
        throw new ApiError(503, "DATABASE_UNAVAILABLE", "Database unavailable. Please try again.");
      }
      next();
    });
  }
  app.use("/api/auth", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: { code: "RATE_LIMITED", message: "Too many requests. Try again later." } },
  }), authRouter, createLoginRouter(options.jwtSecret));
  app.use("/api/events", createEventsRouter(options.jwtSecret));
  app.use("/api/bookings", createBookingsRouter(options.jwtSecret));
  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Endpoint not found." } });
  });
  app.use(handleError);
  return app;
}





