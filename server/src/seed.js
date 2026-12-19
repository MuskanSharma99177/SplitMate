import mongoose from "mongoose";
import { connect, seed } from "./db.js";
try {
  await connect();
  await seed(process.env.DEMO_PASSWORD);
  console.log("Demo users ready");
} finally {
  await mongoose.disconnect();
}
