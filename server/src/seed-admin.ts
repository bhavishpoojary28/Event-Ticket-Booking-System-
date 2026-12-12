import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { registrationSchema } from "./registration";
import { User } from "./user";

async function seedAdmin() {
  const uri = process.env.MONGODB_URI;
  const account = registrationSchema.safeParse({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!uri || !account.success) {
    console.error("Set MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL and a valid ADMIN_PASSWORD.");
    process.exitCode = 1;
    return;
  }

  const { name, email, password } = account.data;
  await mongoose.connect(uri);
  try {
    await User.init();
    const admin = await User.findOneAndUpdate({ email }, {
      $setOnInsert: { name, email, passwordHash: await bcrypt.hash(password, 12), role: "admin" },
    }, { upsert: true, returnDocument: "after" });
    if (admin?.role !== "admin") {
      console.error("This email already belongs to a customer. Choose a separate admin email.");
      process.exitCode = 1;
      return;
    }
    console.log("Administrator account is ready.");
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin().catch(() => {
  console.error("Administrator setup failed. Check the database connection and privileges.");
  process.exitCode = 1;
});
