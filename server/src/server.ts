import mongoose from "mongoose";
import { createApp } from "./app";
import { databaseReady, readConfig } from "./runtime";

async function start() {
  const { uri, jwtSecret, clientOrigin } = readConfig("http://localhost:5173");

  const port = Number(process.env.PORT ?? "3001");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  await databaseReady(uri)();

  const server = createApp({ clientOrigin, jwtSecret }).listen(port, () => console.log(`Doorline API listening on port ${port}`));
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



