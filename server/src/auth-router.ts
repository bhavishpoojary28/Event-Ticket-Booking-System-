import { Router } from "express";
import bcrypt from "bcrypt";
import { mongo } from "mongoose";
import { registrationSchema } from "./registration";
import { User } from "./user";

export const authRouter = Router();

authRouter.post("/register", async (req, res) => {
  const registration = registrationSchema.safeParse(req.body);
  if (!registration.success) {
    res.status(400).json({
      error: { code: "INVALID_REGISTRATION", message: "Enter a valid name, email and password." },
    });
    return;
  }

  const { name, email, password } = registration.data;
  try {
    await User.init();
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, role: "customer" });
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    if (error instanceof mongo.MongoServerError && error.code === 11000) {
      res.status(409).json({ error: { code: "EMAIL_IN_USE", message: "An account already uses that email." } });
      return;
    }
    throw error;
  }
});

