// Pure helpers for the dashboard (no DB), so the rules are unit-tested.

/** Orders that count as sales: paid and not cancelled / returned. */
export const COUNTED = ["paid", "preparing", "shipping", "arrived", "picked_up"] as const;
export const TO_SHIP = ["paid", "preparing"] as const;

export const STATUS_LABEL: Record<string, string> = {
  pending_payment: "Awaiting payment", paid: "Paid", preparing: "Preparing", shipping: "In transit",
  arrived: "Arrived", picked_up: "Picked up", cancelled: "Cancelled", returned: "Returned",
};
export const PAYMENT_LABEL: Record<string, string> = { CREDIT: "Credit card", LINEPAY: "LINE Pay", APPLEPAY: "Apple Pay", VACC: "ATM transfer" };

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
/** ?days=… from the URL → a supported range (anything else = 30). */
export const parseRange = (v: unknown): Range => (RANGES.find((r) => String(r) === v) ?? 30);

/** % change vs the previous period, 1 decimal. null = no baseline (previous was 0 but now isn't). */
export function pctChange(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 1000) / 10;
}

/** A daily series covering 2×days (oldest first) → { previous, current }. */
export function splitPeriods<T>(series: T[], days: number) {
  return { previous: series.slice(0, series.length - days), current: series.slice(-days) };
}

export const sumBy = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((t, r) => t + f(r), 0);

/** Whole hours since a timestamp (floor), or null when there is none. */
export const hoursSince = (d: Date | null, now = new Date()) => (d ? Math.max(0, Math.floor((now.getTime() - d.getTime()) / 3_600_000)) : null);
