import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { createServer } from "vite";
import { connect, seed } from "./db.js";
import { createApp } from "./app.js";

// Run with an isolated, disposable database even when persistent settings exist.
const mongo = await MongoMemoryReplSet.create({
  binary: { version: "7.0.24" },
  replSet: {
    count: 1,
    args: process.platform === "win32" ? [] : ["--nounixsocket"],
  },
});
process.env.MONGODB_URI = mongo.getUri("demo");
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.CLIENT_URL = "http://localhost:5173";
process.env.VITE_API_BASE_URL = "http://localhost:5000";
const pass = randomBytes(9).toString("hex");
await connect();
await seed(pass);
const api = createApp().listen(5000, "127.0.0.1");
const ui = await createServer({
  root: "client",
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
});
await ui.listen();
console.log(
  "Temporary demo at http://localhost:5173 — local demo password:",
  pass,
);
async function stop() {
  api.close();
  await ui.close();
  await mongoose.disconnect();
  await mongo.stop();
  process.exit(0);
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
