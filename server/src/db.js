import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});
const model = (name, fields, index) => {
  const schema = new mongoose.Schema(fields, {
    timestamps: true,
    versionKey: false,
  });
  if (index) schema.index(index);
  return mongoose.model(name, schema);
};
const ref = { type: String, ref: "User", required: true };
const entry = {
  groupId: { type: String, ref: "Group", required: true },
  createdBy: ref,
  amount: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isSafeInteger,
  },
};
const history = { groupId: 1, createdAt: -1 };
export const User = model("User", {
  name: String,
  email: { type: String, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, select: false },
});
export const Group = model(
  "Group",
  {
    name: String,
    members: [ref],
    createdBy: ref,
    revision: { type: Number, default: 0 },
  },
  { members: 1 },
);
export const Expense = model(
  "Expense",
  {
    ...entry,
    description: String,
    paidBy: ref,
    splits: [{ _id: false, userId: ref, amount: Number }],
  },
  history,
);
export const Settlement = model(
  "Settlement",
  { ...entry, from: ref, to: ref },
  history,
);
export async function connect() {
  if (!process.env.MONGODB_URI) throw Error("Configure MONGODB_URI");
  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([User, Group, Expense, Settlement].map((m) => m.init()));
}
export async function seed(password) {
  if (!password || password.length < 8 || Buffer.byteLength(password) > 72)
    throw Error(
      "Configure DEMO_PASSWORD (8 characters minimum, 72 bytes maximum)",
    );
  for (const name of ["Rishabh", "Muskan", "Aditya"]) {
    const email = name.toLowerCase() + "@example.com";
    await User.updateOne(
      { email },
      {
        $setOnInsert: {
          email,
          name,
          passwordHash: await bcrypt.hash(password, 10),
        },
      },
      { upsert: true, timestamps: false },
    );
  }
}
