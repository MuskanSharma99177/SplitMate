import { test, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { connect, seed, User } from "../src/db.js";
import { createApp } from "../src/app.js";
let mongo, api, token, other, group, r, m, a;
const password = randomBytes(16).toString("hex");
const login = (name, pass = password) =>
  api.post("/login").send({ email: name + "@example.com", password: pass });
const post = (path, data, t = token) =>
  api.post(path).auth(t, { type: "bearer" }).send(data);
const get = (path, t = token) => api.get(path).auth(t, { type: "bearer" });
beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: {
      count: 1,
      args: process.platform === "win32" ? [] : ["--nounixsocket"],
    },
  });
  process.env.MONGODB_URI = mongo.getUri("isolated");
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  await connect();
  await seed(password);
  await seed(password);
  api = request(createApp());
  const users = await User.find();
  [r, m, a] = ["Rishabh", "Muskan", "Aditya"].map(
    (name) => users.find((u) => u.name === name).id,
  );
  token = (await login("rishabh")).body.token;
  other = (await login("aditya")).body.token;
  group =
    "/groups/" +
    (await post("/groups", { name: "Pair", memberIds: [m] })).body.id;
}, 180000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
}, 30000);
test("login and safe profiles", async () => {
  expect(token).toBeTruthy();
  const res = await get("/users").expect(200);
  expect(res.body).toHaveLength(3);
  expect(res.text).not.toContain("password");
});
test("wrong credentials", () => login("rishabh", "wrong").expect(401));
test("missing token", () => api.get("/groups").expect(401));
test("expired", () =>
  get(
    "/groups",
    jwt.sign({ sub: r }, process.env.JWT_SECRET, { expiresIn: -1 }),
  ).expect(401));
test("invalid token", () => get("/groups", "invalid").expect(401));
test("creator included once", async () =>
  expect(
    (
      await post("/groups", { name: "Trip", memberIds: [m, m, r] }).expect(201)
    ).body.members.map((u) => u.id),
  ).toEqual([r, m]));
test.each([[[]], [[r]], [["invalid"]], [["0".repeat(24)]]])(
  "invalid members %j",
  (memberIds) => post("/groups", { name: "Bad", memberIds }).expect(400),
);
test("outsider cannot see group", () => get(group, other).expect(403));
test("outsider cannot add expense", () =>
  post(group + "/expenses", {}, other).expect(403));
test("outsider cannot settle", () =>
  post(group + "/settlements", {}, other).expect(403));
test("filtered groups", async () =>
  expect((await get("/groups", other)).body).toEqual([]));
const expense = (amount, paidBy = r) =>
  post(group + "/expenses", { description: "Dinner", amount, paidBy });
test("outside payer", () => expense(100, a).expect(400));
test.each([99, 0, 111.1, 10000001, "100"])("invalid amount %s", (n) =>
  expense(n).expect(400),
);
test("history, balances and concurrent payments", async () => {
  await expense(100).expect(201);
  await expense(300).expect(201);
  const result = (await get(group)).body;
  expect(result.expenses.map((e) => e.amount)).toEqual([300, 100]);
  expect(result.balances.map((b) => b.balance)).toEqual([200, -200]);
  const pay = (amount, to = r) =>
    post(group + "/settlements", { from: m, to, amount });
  await pay(201).expect(400);
  await pay(200, a).expect(400);
  await pay(200, m).expect(400);
  expect(
    (await Promise.all([pay(200), pay(200)])).map((x) => x.status).sort(),
  ).toEqual([201, 400]);
  const final = (await get(group)).body;
  expect(final.total).toBe(400);
  expect(final.balances.map((b) => b.balance)).toEqual([0, 0]);
});
