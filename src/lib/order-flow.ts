// Order status rules for the back office (pure: unit-tested, shared by pages and server actions).

/** Happy path, in order. Admins may move forward (skipping steps is fine), never back. */
export const FLOW = ["paid", "preparing", "shipping", "arrived", "picked_up"] as const;
export type FlowStatus = (typeof FLOW)[number];

/** Only before the parcel leaves: afterwards the customer asks for a return instead. */
export const CANCELLABLE = ["pending_payment", "paid", "preparing"] as const;
/**
 * What the customer may cancel themselves: paid and not yet shipped. Unpaid orders are left alone (a late payment
 * notice could still arrive); they expire on their own.
 * ponytail: "preparing" is allowed too; tighten to "paid" only if the shop starts packing right away.
 */
export const canCancelByCustomer = (status: string) => status === "paid" || status === "preparing";
export const canCancel = (status: string) => (CANCELLABLE as readonly string[]).includes(status);

/**
 * An unpaid order is cancelled automatically after this long. The ATM account (ExpireDate = tomorrow, Taipei) can still receive
 * money until the end of the next day, ~48 h after checkout; the extra day absorbs a slow bank notice. A payment that still
 * arrives later is handled in markPaid (paid after cancel → "Refund needed").
 */
export const UNPAID_EXPIRY_HOURS = 72;
export const isExpiredUnpaid = (status: string, createdAt: Date, now: Date) =>
  status === "pending_payment" && now.getTime() - createdAt.getTime() >= UNPAID_EXPIRY_HOURS * 3_600_000;

/** Statuses an order can be moved to by hand from `status`. */
export function nextStatuses(status: string): FlowStatus[] {
  const i = FLOW.indexOf(status as FlowStatus);
  return i < 0 ? [] : FLOW.slice(i + 1);
}
export const canMove = (from: string, to: string) => (nextStatuses(from) as string[]).includes(to);

// Returns: the customer asks once (requested), the admin approves or rejects, then marks the parcel received (status → returned).
// ponytail: no return-window check (no per-step dates yet); the admin judges "within 7 days" when approving.
export type ReturnStatus = "requested" | "approved" | "rejected";
export const canRequestReturn = (status: string, returnStatus: string | null) => (status === "arrived" || status === "picked_up") && returnStatus === null;
export const canDecideReturn = (returnStatus: string | null) => returnStatus === "requested";
export const canReceiveReturn = (status: string, returnStatus: string | null) => returnStatus === "approved" && status !== "returned";
export const RETURN_REASON = { min: 5, max: 500 } as const;

/** Tabs on /admin/orders. `to_ship`, `refund` and `returns` are virtual filters. */
export const TABS = ["all", "to_ship", "shipping", "arrived", "picked_up", "pending_payment", "cancelled", "refund", "returns"] as const;
export type Tab = (typeof TABS)[number];
export const TAB_LABEL: Record<Tab, string> = {
  all: "All", to_ship: "To ship", shipping: "In transit", arrived: "Arrived", picked_up: "Picked up",
  pending_payment: "Awaiting payment", cancelled: "Cancelled", refund: "Refunds needed", returns: "Returns",
};

export const PAGE_SIZE = 20;
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);

/** URL search params → a safe query. Anything unexpected falls back to the default. */
export function parseOrderQuery(sp: Record<string, unknown>) {
  const tab = TABS.find((t) => t === first(sp.status)) ?? "all";
  const raw = first(sp.q);
  const q = typeof raw === "string" ? raw.trim().slice(0, 60) : "";
  const n = Number(first(sp.page));
  return { tab, q, page: Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1 };
}

/** Make user text safe inside LIKE '%…%' (the % and _ wildcards, and the escape char itself, match literally). */
export const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export const ORDER_NUMBER = /^9L[0-9A-Z]{6,30}$/;
