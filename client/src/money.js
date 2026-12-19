export function parseMoney(text) {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export const decimal = (n) =>
  Math.floor(n / 100) + "." + String(n % 100).padStart(2, "0");
export const money = (n) =>
  "₹" +
  Math.floor(Math.abs(n) / 100).toLocaleString("en-IN") +
  "." +
  String(Math.abs(n) % 100).padStart(2, "0");
