// @vitest-environment jsdom
import { test, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import Balance from "./Balance";
afterEach(cleanup);
test.each([
  [0, "Settled"],
  [-100, "You owe ₹1.00"],
  [150, "You get back ₹1.50"],
])("balance %i", (n, text) => {
  const view = render(<Balance mine n={n} />);
  expect(view.container.textContent).toBe(text);
});
