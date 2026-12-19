import { test, expect } from "vitest";
import {
  splitExpense,
  calculateBalances,
  suggestions,
  validPayment,
} from "../src/money.js";
import { parseMoney, money } from "../../client/src/money.js";
const ids = ["r", "m", "a"],
  members = ids.map((id) => ({ id }));
const bill = (paidBy, amount) => ({
  paidBy,
  amount,
  splits: splitExpense(amount, ids),
});
const bills = [bill("r", 90000), bill("m", 150000), bill("a", 60000)];
const rows = calculateBalances(members, bills).balances;
test.each([100, 10000000, 10000, 101, 90000])("conserves %i", (n) => {
  const parts = splitExpense(n, ids);
  expect(parts).toEqual(splitExpense(n, ids));
  expect(parts.reduce((a, b) => a + b.amount, 0)).toBe(n);
  expect(parts.map((s) => s.amount)).toEqual(
    Array.from({ length: 3 }, (_, i) => Math.floor((n + 2 - i) / 3)),
  );
});
test.each([0, -1, 99, 10000001, 101.2, NaN, "100"])("rejects %s", (n) =>
  expect(() => splitExpense(n, ids)).toThrow(),
);
test.each([[[]], [["a"]], [["a", "a"]]])("invalid members %j", (list) =>
  expect(() => splitExpense(100, list)).toThrow(),
);
test("payer also owes their own share", () =>
  expect(
    calculateBalances(members, [bills[0]]).balances.map((r) => r.balance),
  ).toEqual([60000, -30000, -30000]));
test("trip balances", () =>
  expect(rows.map((r) => r.balance)).toEqual([-10000, 50000, -40000]));
test("partial payment", () =>
  expect(
    calculateBalances(members, bills, [
      { from: "r", to: "m", amount: 5000 },
    ]).balances.map((r) => r.balance),
  ).toEqual([-5000, 45000, -40000]));
test("suggestions clear balances without changing expenses", () => {
  const payments = suggestions(rows);
  expect(payments).toEqual([
    { from: "r", to: "m", amount: 10000 },
    { from: "a", to: "m", amount: 40000 },
  ]);
  const result = calculateBalances(members, bills, payments);
  expect(result.total).toBe(300000);
  expect(result.balances.every((r) => r.balance === 0)).toBe(true);
});
test("overpayment", () =>
  expect(validPayment(rows, { from: "r", to: "m", amount: 10001 })).toBe(
    false,
  ));
test("reject corrupted ledger", () =>
  expect(() =>
    calculateBalances(members, [{ ...bills[0], amount: 100 }]),
  ).toThrow());
test.each([
  ["1", 100],
  ["10.1", 1010],
  ["0.01", 1],
  ["1.001", null],
  ["1e2", null],
  ["-1", null],
])("convert %s", (input, n) => expect(parseMoney(input)).toBe(n));
test("Indian currency", () => expect(money(10000000)).toBe("₹1,00,000.00"));
