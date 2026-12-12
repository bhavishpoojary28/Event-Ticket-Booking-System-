import express from "express";
import { createApp } from "./server/src/app";
import { readConfig, databaseReady } from "./server/src/runtime";

const { uri, clientOrigin, jwtSecret } = readConfig();
const app = express();
app.set("trust proxy", 1);
createApp({ clientOrigin, jwtSecret, ensureDatabase: databaseReady(uri) }, app);

export default app;
