import { Router } from "express";
import { registrationSchema } from "./registration";

export const authRouter = Router();

authRouter.post("/register", (req, res) => {
  if (!registrationSchema.safeParse(req.body).success) {
    res.status(400).json({
      error: { code: "INVALID_REGISTRATION", message: "Enter a valid name, email and password." },
    });
    return;
  }

  res.status(501).json({
    error: { code: "REGISTRATION_UNAVAILABLE", message: "Registration is unavailable." },
  });
});
