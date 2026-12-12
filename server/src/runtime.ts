import mongoose from "mongoose";
import { createAccessTokens } from "./access-tokens";

export function readConfig(defaultOrigin?: string) {
  const uri = process.env.MONGODB_URI;
  if (!uri?.trim()) throw new Error("Set MONGODB_URI to a MongoDB replica-set connection string.");
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret?.trim()) throw new Error("Set JWT_SECRET before starting the API.");
  createAccessTokens(jwtSecret);

  const clientOrigin = process.env.CLIENT_ORIGIN ?? defaultOrigin;
  const url = clientOrigin && URL.parse(clientOrigin);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.origin !== clientOrigin) {
    throw new Error("CLIENT_ORIGIN must be a plain HTTP(S) origin, such as http://localhost:5173.");
  }
  return { uri, jwtSecret, clientOrigin };
}

export function databaseReady(uri: string) {
  let pending: Promise<void> | undefined;
  let verified = false;

  async function connect() {
    try {
      await mongoose.connect(uri);
      const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
      if (!hello?.setName && hello?.msg !== "isdbgrid") {
        throw new Error("Doorline requires a MongoDB deployment that supports transactions.");
      }
      verified = true;
    } catch (error) {
      await mongoose.disconnect();
      throw error;
    } finally {
      pending = undefined;
    }
  }

  // Concurrent cold requests must share both the connection and the topology check.
  return async () => {
    if (verified && mongoose.connection.readyState === 1) return;
    verified = false;
    pending ??= connect();
    await pending;
  };
}
