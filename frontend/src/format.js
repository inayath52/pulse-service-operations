const integer = new Intl.NumberFormat("en-US");
export const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});
export const number = (n) => (n == null ? "—" : integer.format(Math.round(n)));
export const percent = (n) => (n == null ? "—" : n.toFixed(2) + "%");
export const money = (n) => (n == null ? "—" : dollars.format(n));
export const day = (date) =>
  date
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      }).format(new Date(date + "T00:00:00Z"))
    : "";
export const range = (start, end) => day(start) + " – " + day(end);
export const pp = (n) =>
  n == null
    ? "—"
    : Math.abs(n) < 0.005
      ? "0.00 pp"
      : (n >= 0 ? "+" : "−") + Math.abs(n).toFixed(2) + " pp";
export const ms = (n) => (n == null ? "—" : number(n) + " ms");
export const minusDays = (end, n) => {
  const date = new Date(end + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - n);
  return date.toISOString().slice(0, 10);
};
export async function api(path, signal) {
  const response = await fetch(path, { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      typeof body.detail === "string"
        ? body.detail
        : "The API could not load the data.",
    );
  }
  return response.json();
}
