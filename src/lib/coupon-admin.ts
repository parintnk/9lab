import { nt } from "./shop.ts";

// Coupon rules for the back office (pure: unit-tested, shared by the form, pages and server actions).
export const KINDS = ["amount", "percent", "shipping", "gift"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = { amount: "Amount off (NT$)", percent: "Percent off", shipping: "Free shipping", gift: "Free gift" };

export const CODE = /^[A-Z0-9][A-Z0-9_-]{2,31}$/;
export const MAX_VALUE = 100_000;
export const MAX_SPEND = 1_000_000;

export type CouponInput = {
  code: string; title: string; kind: Kind; value: number; maxDiscount: number | null; minSpend: number;
  shippingOnly: "cvs_711" | "home" | null; giftVariantId: number | null; claimable: boolean;
  startsAt: Date | null; endsAt: Date | null; active: boolean;
};

const whole = (n: unknown, min: number, max: number) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

/** Error message for a proposed coupon, or null when it's fine. (`code` is expected already upper-cased.) */
export function couponProblem(c: CouponInput): string | null {
  if (!CODE.test(c.code)) return "The code needs 3–32 characters: capital letters, numbers, dashes or underscores";
  const title = c.title.trim();
  if (!title || title.length > 60) return "Give the coupon a title of up to 60 characters";
  if (!(KINDS as readonly string[]).includes(c.kind)) return "Choose a coupon type";
  if (c.kind === "amount" && !whole(c.value, 1, MAX_VALUE)) return `The discount must be a whole number of NT$ from 1 to ${MAX_VALUE.toLocaleString("en-US")}`;
  if (c.kind === "percent") {
    if (!whole(c.value, 1, 100)) return "The percentage must be a whole number from 1 to 100";
    if (c.maxDiscount !== null && !whole(c.maxDiscount, 1, MAX_VALUE)) return "The maximum discount must be a whole number of NT$, or empty for no limit";
  }
  if (c.kind === "gift" && !whole(c.giftVariantId, 1, 2_147_483_647)) return "Choose the product option that is given as a gift";
  if (!whole(c.minSpend, 0, MAX_SPEND)) return `The minimum spend must be a whole number from 0 to ${MAX_SPEND.toLocaleString("en-US")}`;
  if (c.shippingOnly !== null && c.shippingOnly !== "cvs_711" && c.shippingOnly !== "home") return "Choose a valid shipping method";
  if (c.startsAt && c.endsAt && c.endsAt <= c.startsAt) return "The end must be after the start";
  return null;
}

/** Fields that don't apply to the chosen type are cleared, so a stale value can never leak into pricing. */
export function normalizeInput(c: CouponInput): CouponInput {
  return {
    ...c, title: c.title.trim(),
    value: c.kind === "amount" || c.kind === "percent" ? c.value : 0,
    maxDiscount: c.kind === "percent" ? c.maxDiscount : null,
    giftVariantId: c.kind === "gift" ? c.giftVariantId : null,
  };
}

export type CouponStatus = "active" | "scheduled" | "expired" | "inactive";
export function couponStatus(c: { active: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()): CouponStatus {
  if (!c.active) return "inactive";
  if (c.startsAt && c.startsAt > now) return "scheduled";
  if (c.endsAt && c.endsAt < now) return "expired";
  return "active";
}

export function couponSummary(c: { kind: string; value: number; maxDiscount: number | null }): string {
  switch (c.kind) {
    case "amount": return `${nt(c.value)} off`;
    case "percent": return `${c.value}% off${c.maxDiscount != null ? `, max ${nt(c.maxDiscount)}` : ""}`;
    case "shipping": return "Free shipping";
    case "gift": return "Free gift";
    default: return c.kind;
  }
}

/* Taipei time: the admin types wall-clock time in Taiwan (UTC+8, no daylight saving); the DB keeps UTC. */
const TAIPEI_MS = 8 * 3_600_000;
const INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** "2026-11-01T09:30" (a datetime-local value, Taipei time) → the real instant. "" or garbage → null. */
export function taipeiInputToDate(s: string): Date | null {
  const m = INPUT.exec(s.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d, h, mi) - TAIPEI_MS);
  const back = new Date(t.getTime() + TAIPEI_MS); // reject 2026-02-31 and friends (they roll over into the next month)
  return back.getUTCFullYear() === y && back.getUTCMonth() === mo - 1 && back.getUTCDate() === d && back.getUTCHours() === h && back.getUTCMinutes() === mi ? t : null;
}
export const dateToTaipeiInput = (d: Date | null) => (d ? new Date(d.getTime() + TAIPEI_MS).toISOString().slice(0, 16) : "");

export const COUPON_TABS = ["all", "active", "scheduled", "expired", "inactive"] as const;
export type CouponTab = (typeof COUPON_TABS)[number];
export const COUPON_TAB_LABEL: Record<CouponTab, string> = { all: "All", active: "Active", scheduled: "Scheduled", expired: "Expired", inactive: "Inactive" };
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
export function parseCouponQuery(sp: Record<string, unknown>) {
  const tab = COUPON_TABS.find((t) => t === first(sp.status)) ?? "all";
  const raw = first(sp.q);
  return { tab, q: typeof raw === "string" ? raw.trim().slice(0, 60) : "" };
}
