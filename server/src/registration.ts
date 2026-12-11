import { z } from "zod";

export const registrationSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(12).refine((password) => Buffer.byteLength(password, "utf8") <= 72),
});

