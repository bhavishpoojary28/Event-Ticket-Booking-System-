import express from "express";
import { authRouter } from "./auth-router";

export function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRouter);
  return app;
}
