import { chromium } from "playwright";
if (!process.env.DEMO_PASSWORD)
  throw Error("Set DEMO_PASSWORD for the running local demo");
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const p = await browser.newPage();
p.setDefaultTimeout(6000);
p.on("pageerror", (e) => console.log("ERROR", e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const field = (name) => p.getByLabel(name, { exact: true });
const see = (t) => p.getByText(t, { exact: true }).first().waitFor();
const check = async (name) => {
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    assert(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("dialog")].every(
            (d) => d.scrollWidth <= d.clientWidth,
          ),
      ),
      name + width,
    );
    if ([390, 1440].includes(width))
      await p.screenshot({
        path: "screenshots/" + name + width + ".png",
        fullPage: true,
        animations: "disabled",
      });
  }
};
const login = async (name) => {
  await click(name);
  await p.locator("input[name=password]").fill(process.env.DEMO_PASSWORD);
  await click("Sign in");
  await see("Hi, " + name);
};
try {
  await p.goto("http://localhost:5173/");
  await see("Welcome back");
  await check("login");
  await login("Rishabh");
  await click("Create group");
  await field("Group name").fill("Goa Trip");
  await p.getByRole("checkbox", { name: /Muskan/ }).check();
  await p.getByRole("checkbox", { name: /Aditya/ }).check();
  await p.locator("dialog button[type=button]").last().waitFor();
  await p
    .locator("dialog")
    .getByRole("button", { name: "Create group" })
    .click();
  await see("Goa Trip");
  for (const [desc, payer, amt] of [
    ["Dinner", "Rishabh", 900],
    ["Hotel", "Muskan", 1500],
    ["Taxi", "Aditya", 600],
  ]) {
    await click("Add expense");
    await field("Description").fill(desc);
    await p.locator("select[name=payer]").selectOption({ label: payer });
    await field("Amount (₹)").fill(String(amt));
    await click("Save expense");
    await see(desc);
  }
  await see("Owes ₹100.00");
  await see("Gets back ₹500.00");
  await see("Owes ₹400.00");
  await see("₹3,000.00");
  await p.waitForTimeout(4400);
  await check("trip");
  await p.getByRole("link", { name: "My groups" }).click();
  await see("Goa Trip");
  await check("dashboard");
  await p.getByText("Goa Trip").first().click();
  for (let i = 0; i < 2; i++) {
    await click("Settle up");
    await click("Confirm payment");
    await see("Settled");
  }
  await see("All settled");
  await p.reload();
  await see("All settled");
  await see("₹3,000.00");
  await click("Log out");
  await login("Muskan");
  await p.getByText("Goa Trip").first().click();
  await click("Add expense");
  await field("Amount (₹)").fill("100");
  await see("₹33.34");
  await check("split");
  await field("Description").fill("Coffee");
  await click("Save expense");
  await see("Coffee");
  await p.getByText("Coffee", { exact: true }).click();
  await see("₹33.34");
  console.log("PASS");
} finally {
  await browser.close();
}
