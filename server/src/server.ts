import mongoose from "mongoose";
import { createApp } from "./app";
import { createAccessTokens } from "./access-tokens";

async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI to a MongoDB replica-set connection string.");

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret?.trim()) throw new Error("Set JWT_SECRET before starting the API.");
  createAccessTokens(jwtSecret);

  const origin = process.env.CLIENT_ORIGIN ?? "http://localhost:5173";
  const url = URL.parse(origin);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.origin !== origin) {
    throw new Error("CLIENT_ORIGIN must be a plain HTTP(S) origin, such as http://localhost:5173.");
  }

  const port = Number(process.env.PORT ?? "3001");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  await mongoose.connect(uri);
  const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
  if (!hello?.setName && hello?.msg !== "isdbgrid") {
    throw new Error("Doorline requires a MongoDB deployment that supports transactions.");
  }

  const server = createApp({ clientOrigin: origin, jwtSecret }).listen(port, () => console.log(`Doorline API listening on port ${port}`));
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      server.close(() => void mongoose.disconnect());
    });
  }
}

start().catch(async (error: unknown) => {
  const message = error instanceof Error && error.name === "Error" ? error.message : "MongoDB connection failed.";
  console.error(message);
  process.exitCode = 1;
  await mongoose.disconnect();
});



