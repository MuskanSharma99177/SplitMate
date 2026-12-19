export function splitExpense(amount, ids) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 100 ||
    amount > 10000000 ||
    ids.length < 2 ||
    new Set(ids).size !== ids.length
  )
    throw Error("Invalid amount or members");
  const base = Math.floor(amount / ids.length);
  return ids.map((userId, i) => ({
    userId,
    amount: base + Number(i < amount % ids.length),
  }));
}
function add(a, b) {
  if (!Number.isSafeInteger(a + b)) throw Error("Unsafe ledger total");
  return a + b;
}
export function calculateBalances(members, expenses, settlements = []) {
  const rows = new Map(
    members.map((m) => [m.id, { ...m, paid: 0, share: 0, balance: 0 }]),
  );
  let total = 0;
  for (const e of expenses) {
    total = add(total, e.amount);
    const payer = rows.get(e.paidBy);
    payer.paid = add(payer.paid, e.amount);
    for (const s of e.splits) {
      const row = rows.get(s.userId);
      row.share = add(row.share, s.amount);
    }
  }
  for (const row of rows.values()) row.balance = row.paid - row.share;
  for (const s of settlements) {
    const sender = rows.get(s.from),
      receiver = rows.get(s.to);
    sender.balance = add(sender.balance, s.amount);
    receiver.balance = add(receiver.balance, -s.amount);
  }
  const balances = [...rows.values()];
  if (balances.reduce((sum, r) => add(sum, r.balance), 0) !== 0)
    throw Error("Unbalanced ledger");
  return { total, balances };
}
export function suggestions(rows) {
  const debtors = rows.filter((r) => r.balance < 0),
    creditors = rows.filter((r) => r.balance > 0).map((r) => ({ ...r }));
  const result = [];
  let i = 0;
  for (const debtor of debtors) {
    let due = -debtor.balance;
    while (due) {
      const creditor = creditors[i];
      const amount = Math.min(due, creditor.balance);
      result.push({ from: debtor.id, to: creditor.id, amount });
      due -= amount;
      creditor.balance -= amount;
      if (!creditor.balance) i++;
    }
  }
  return result;
}
export function validPayment(rows, { from, to, amount }) {
  return (
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    from !== to &&
    rows.find((r) => r.id === from)?.balance <= -amount &&
    rows.find((r) => r.id === to)?.balance >= amount
  );
}
