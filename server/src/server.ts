import mongoose from "mongoose";
import { createApp } from "./app";

async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI to a MongoDB replica-set connection string.");

  const port = Number(process.env.PORT ?? "3001");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  await mongoose.connect(uri);
  const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
  if (!hello?.setName && hello?.msg !== "isdbgrid") {
    throw new Error("Doorline requires a MongoDB deployment that supports transactions.");
  }

  const server = createApp().listen(port, () => console.log(`Doorline API listening on port ${port}`));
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
