// Add-on deal pricing: pure (shared by the cart, checkout, the order and tests). Prices always come from the DB.
type L = { variantId: number; qty: number; price: number };

/**
 * NT$ off per variant. A deal gives its special price to ONE unit, and only while the cart holds at least one
 * other line that isn't itself a deal (so two deals can't discount each other, and buying the deal item alone costs full price).
 */
export function dealOffs(lines: L[], deals: Map<number, number>): Map<number, number> {
  const live = lines.filter((l) => l.qty > 0);
  const off = new Map<number, number>();
  for (const l of live) {
    const deal = deals.get(l.variantId);
    if (deal === undefined || !(deal > 0 && deal < l.price)) continue;
    if (!live.some((o) => o.variantId !== l.variantId && !isDeal(o, deals))) continue;
    off.set(l.variantId, l.price - deal);
  }
  return off;
}

const isDeal = (l: L, deals: Map<number, number>) => { const d = deals.get(l.variantId); return d !== undefined && d > 0 && d < l.price; };

/** What a cart line costs: price × qty, less its add-on discount (0 when none). */
export const lineTotal = (l: { price: number; qty: number; dealOff?: number }) => l.price * l.qty - (l.qty > 0 ? (l.dealOff ?? 0) : 0);

/** Order rows for a line: with a deal, the discounted unit and the rest are separate rows so price × qty adds up exactly. */
export function orderRows(l: { price: number; qty: number; dealOff?: number }): { price: number; qty: number; deal: boolean }[] {
  if (!l.dealOff || l.qty < 1) return [{ price: l.price, qty: l.qty, deal: false }];
  return [{ price: l.price - l.dealOff, qty: 1, deal: true }, ...(l.qty > 1 ? [{ price: l.price, qty: l.qty - 1, deal: false }] : [])];
}
