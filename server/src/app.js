import express from "express";
import helmet from "helmet";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { Group, User, Expense, Settlement } from "./db.js";
import {
  splitExpense,
  calculateBalances,
  suggestions,
  validPayment,
} from "./money.js";

const id = z.string().regex(/^[a-f0-9]{24}$/, "Invalid ID");
const login = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z
    .string()
    .min(1)
    .refine((v) => Buffer.byteLength(v) <= 72),
});
const groupInput = z.object({
  name: z.string().trim().min(1).max(60),
  memberIds: z.array(id),
});
const expense = z.object({
  description: z.string().trim().min(1).max(120),
  amount: z.number().int().min(100).max(10000000),
  paidBy: id,
});
const payment = z.object({
  from: id,
  to: id,
  amount: z.number().int().positive(),
});
const profile = (u) => ({ id: String(u._id), name: u.name, email: u.email });
function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function ledger(group, session = null) {
  const groupId = String(group._id);
  // Run sequentially because transaction sessions cannot execute parallel queries.
  const people = await User.find({ _id: { $in: group.members } })
    .session(session)
    .lean();
  const members = group.members.map((id) =>
    profile(people.find((u) => String(u._id) === id)),
  );
  const history = (model) =>
    model
      .find({ groupId })
      .sort({ createdAt: -1, _id: -1 })
      .session(session)
      .lean();
  const expenses = await history(Expense),
    settlements = await history(Settlement);
  const { total, balances } = calculateBalances(members, expenses, settlements);
  return {
    id: groupId,
    name: group.name,
    updatedAt: group.updatedAt,
    members,
    total,
    balances,
    expenses,
    settlements,
    suggestions: suggestions(balances),
  };
}
export function createApp() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw Error("Configure JWT_SECRET with at least 32 characters");
  const app = express();
  app.use(
    helmet(),
    cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }),
    express.json({ limit: "16kb" }),
  );
  app.post(
    "/login",
    rateLimit({
      windowMs: 60000,
      limit: 20,
      message: { message: "Try again in a minute" },
    }),
    async (req, res) => {
      const data = login.parse(req.body);
      const user = await User.findOne({ email: data.email }).select(
        "+passwordHash",
      );
      if (!user || !(await bcrypt.compare(data.password, user.passwordHash)))
        fail(401, "Invalid email or password");
      res.json({
        user: profile(user),
        token: jwt.sign({ sub: user.id }, secret, {
          expiresIn: process.env.JWT_EXPIRES_IN || "1d",
        }),
      });
    },
  );
  app.use(async (req, res, next) => {
    try {
      const token = req.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
      req.uid = id.parse(
        jwt.verify(token, secret, { algorithms: ["HS256"] }).sub,
      );
    } catch {
      fail(401, "Please sign in again");
    }
    if (!(await User.exists({ _id: req.uid })))
      fail(401, "Please sign in again");
    next();
  });
  app.get("/users", async (req, res) =>
    res.json((await User.find().sort({ name: 1 })).map(profile)),
  );
  app.post("/groups", async (req, res) => {
    const { name, memberIds } = groupInput.parse(req.body);
    const members = [...new Set([req.uid, ...memberIds])];
    if (members.length < 2) fail(400, "Select at least one additional member");
    if (
      (await User.countDocuments({ _id: { $in: members } })) !== members.length
    )
      fail(400, "Unknown member");
    const group = await Group.create({ name, members, createdBy: req.uid });
    res.status(201).json(await ledger(group));
  });
  app.get("/groups", async (req, res) => {
    const groups = await Group.find({ members: req.uid }).sort({
      updatedAt: -1,
    });
    const summaries = [];
    for (const group of groups) {
      const { id, name, members, total, balances, updatedAt } =
        await ledger(group);
      summaries.push({
        id,
        name,
        members,
        total,
        updatedAt,
        balance: balances.find((r) => r.id === req.uid).balance,
      });
    }
    res.json(summaries);
  });
  app.use("/groups/:id", async (req, res, next) => {
    req.group = await Group.findById(id.parse(req.params.id));
    if (!req.group) fail(404, "Group not found");
    if (!req.group.members.includes(req.uid))
      fail(403, "You do not have access to this group");
    next();
  });
  app.get("/groups/:id", async (req, res) => res.json(await ledger(req.group)));
  function record(model, schema) {
    return async (req, res) => {
      const data = schema.parse(req.body);
      const groupId = req.group.id;
      const result = await mongoose.connection.transaction(async (session) => {
        // Both kinds of write touch the group first. A competing transaction must retry with a fresh snapshot.
        const group = await Group.findOneAndUpdate(
          { _id: groupId, members: req.uid },
          { $inc: { revision: 1 } },
          { returnDocument: "after", session },
        );
        if (!group) fail(403, "Access denied");
        const entry = { ...data, groupId, createdBy: req.uid };
        if (model === Expense) {
          if (!group.members.includes(data.paidBy))
            fail(400, "Payer must be a group member");
          entry.splits = splitExpense(data.amount, group.members);
        } else {
          const { balances } = await ledger(group, session);
          if (!validPayment(balances, data))
            fail(
              400,
              "Select a debtor and creditor and stay within their outstanding balances",
            );
        }
        const [created] = await model.create([entry], { session });
        return created;
      });
      res.status(201).json(result);
    };
  }
  app.post("/groups/:id/expenses", record(Expense, expense));
  app.post("/groups/:id/settlements", record(Settlement, payment));
  app.use(() => fail(404, "Resource not found"));
  app.use((err, req, res, next) => {
    if (err instanceof z.ZodError) {
      const issue = err.issues[0];
      return res
        .status(400)
        .json({
          message: [issue.path.join("."), issue.message]
            .filter(Boolean)
            .join(" — "),
        });
    }
    const status = err.status || 500;
    res
      .status(status)
      .json({
        message:
          status >= 500
            ? "Unexpected server error"
            : err.type
              ? "Invalid request body"
              : err.message,
      });
  });
  return app;
}
