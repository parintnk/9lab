import type { Line, PricedLine } from "./cart-actions";

// Shop rules shared by client + server.
export const MAX_QTY = 99;

export const nt = (n: number) => `NT$${n.toLocaleString("en-US")}`;
/** The two ways to ship (names only: what they cost is a store setting, see `Rates`). */
export const SHIPPING = { cvs_711: { label: "7-ELEVEN store pickup" }, home: { label: "Home delivery" } } as const;
export type ShippingMethod = keyof typeof SHIPPING;

/** Shipping prices the admin can change (Settings page). Defaults apply until the store sets its own. */
export type Rates = { freeMin: number; fee: Record<ShippingMethod, number> };
export const DEFAULT_RATES: Rates = { freeMin: 1500, fee: { cvs_711: 60, home: 100 } };
export const shippingFee = (m: ShippingMethod, subtotal: number, rates: Rates = DEFAULT_RATES) => (subtotal >= rates.freeMin ? 0 : rates.fee[m]);
export const pointsFor = (subtotal: number) => Math.floor(subtotal / 100); // 1 point per NT$100

/** Live cart lines + last fetched prices: qty is instant, names/prices come from the DB. */
export function withPrices(lines: Line[], priced: PricedLine[]): PricedLine[] {
  const byId = new Map(priced.map((p) => [p.variantId, p]));
  return lines.flatMap((l) => {
    const p = byId.get(l.variantId);
    return p ? [{ ...p, qty: Math.min(l.qty, p.stock) }] : [];
  });
}
