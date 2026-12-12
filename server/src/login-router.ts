import bcrypt from "bcrypt";
import { Router } from "express";
import { z } from "zod";
import { createAccessTokens } from "./access-tokens";
import { registrationSchema } from "./registration";
import { User } from "./user";

const loginSchema = registrationSchema.pick({ email: true }).extend({
  password: z.string().min(1).refine(password => Buffer.byteLength(password, "utf8") <= 72),
});

const dummyHash = bcrypt.hash("doorline-login-timing-placeholder", 12);

export function createLoginRouter(jwtSecret?: string) {
  const router = Router();
  const tokens = jwtSecret ? createAccessTokens(jwtSecret) : undefined;

  router.post("/login", async (req, res) => {
    const credentials = loginSchema.safeParse(req.body);
    if (!tokens || !credentials.success) {
      res.status(tokens ? 400 : 503).json({
        error: tokens
          ? { code: "INVALID_LOGIN", message: "Enter your email address and password." }
          : { code: "LOGIN_UNAVAILABLE", message: "Login is unavailable." },
      });
      return;
    }

    const { email, password } = credentials.data;
    const user = await User.findOne({ email }).select("+passwordHash");
    const matches = await bcrypt.compare(password, user?.passwordHash ?? await dummyHash);
    if (!user || !matches) {
      res.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." } });
      return;
    }

    res.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token: tokens.issue(user.id),
    });
  });

  return router;
}
