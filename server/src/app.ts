import express from "express";
import { registrationSchema } from "./registration";

export function createApp() {
  const app = express();
  app.use(express.json());

  app.post("/api/auth/register", (req, res) => {
    if (!registrationSchema.safeParse(req.body).success) {
      res.status(400).json({
        error: { code: "INVALID_REGISTRATION", message: "Enter a valid name, email and password." },
      });
      return;
    }

    res.status(501).json({ error: { code: "REGISTRATION_UNAVAILABLE", message: "Registration is unavailable." } });
  });

  return app;
}
