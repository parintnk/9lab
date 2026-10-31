// Members in the admin: rules that need no database (shared by the server action, the page and the tests).
export const POINTS_MAX = 10_000; // one adjustment
export const REASON = { min: 3, max: 200 } as const;
export const MEMBERS_PAGE = 20;

/** A manual points change: whole number, not zero, within the limit, with a reason, and the balance never goes below 0. */
export function checkAdjustment(balance: number, delta: unknown, reason: unknown): { ok: true; delta: number; reason: string } | { error: string } {
  if (typeof delta !== "number" || !Number.isInteger(delta) || delta === 0) return { error: "Enter a whole number of points (not 0)" };
  if (Math.abs(delta) > POINTS_MAX) return { error: `At most ${POINTS_MAX.toLocaleString("en-US")} points at a time` };
  const r = typeof reason === "string" ? reason.trim() : "";
  if (r.length < REASON.min) return { error: `Write a reason (at least ${REASON.min} characters)` };
  if (r.length > REASON.max) return { error: `Keep the reason under ${REASON.max} characters` };
  if (balance + delta < 0) return { error: `The member only has ${balance} ${balance === 1 ? "point" : "points"}: you can take at most ${balance}` };
  return { ok: true, delta, reason: r };
}

/** What the ledger line says: the ledger is the audit trail, so it names the admin. */
export const adjustmentReason = (reason: string, adminEmail: string) => `Admin adjustment: ${reason} (by ${adminEmail})`;

export type WalletState = "Claimed" | "Used" | "Expired";
/** State of a coupon in a member's wallet: used wins, then expired / switched off, otherwise ready to use. */
export function walletState(c: { usedAt: Date | null; endsAt: Date | null; active: boolean }, now: Date): WalletState {
  if (c.usedAt) return "Used";
  if (!c.active || (c.endsAt && c.endsAt < now)) return "Expired";
  return "Claimed";
}

export function parseMemberQuery(sp: Record<string, unknown>) {
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);
  const q = typeof one(sp.q) === "string" ? (one(sp.q) as string).trim().slice(0, 100) : "";
  const n = Number(one(sp.page));
  return { q, page: Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1 };
}
