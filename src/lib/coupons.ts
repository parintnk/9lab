import { nt, SHIPPING, shippingFee, type Rates, type ShippingMethod } from "./shop.ts";

export type CouponRule = {
  kind: string; // amount | percent | shipping | gift
  value: number; maxDiscount: number | null; minSpend: number;
  shippingOnly: string | null; startsAt: Date | null; endsAt: Date | null; active: boolean;
  giftVariantId: number | null;
};

export type Applied = { ok: true; discount: number; shippingFee: number; giftVariantId: number | null } | { ok: false; error: string };

/**
 * The one place that decides what a coupon does to an order. Used by the cart preview, the checkout
 * summary and placeOrder (the server's answer is the one that counts).
 */
export function evaluateCoupon(c: CouponRule, o: { subtotal: number; shipping: ShippingMethod; giftInStock?: boolean; rates?: Rates }, now = new Date()): Applied {
  if (!c.active || (c.startsAt && c.startsAt > now) || (c.endsAt && c.endsAt < now)) return { ok: false, error: "This coupon has expired" };
  if (o.subtotal < c.minSpend) return { ok: false, error: `Spend ${nt(c.minSpend)} or more to use this coupon` };
  if (c.shippingOnly && c.shippingOnly !== o.shipping) return { ok: false, error: `Only valid with ${SHIPPING[c.shippingOnly as ShippingMethod]?.label ?? c.shippingOnly}` };

  const fee = shippingFee(o.shipping, o.subtotal, o.rates);
  switch (c.kind) {
    case "amount": return { ok: true, discount: Math.min(c.value, o.subtotal), shippingFee: fee, giftVariantId: null };
    case "percent": {
      const d = Math.floor((o.subtotal * c.value) / 100);
      return { ok: true, discount: c.maxDiscount == null ? d : Math.min(d, c.maxDiscount), shippingFee: fee, giftVariantId: null };
    }
    case "shipping": return { ok: true, discount: 0, shippingFee: 0, giftVariantId: null };
    case "gift":
      if (!c.giftVariantId || !o.giftInStock) return { ok: false, error: "The free gift is out of stock" };
      return { ok: true, discount: 0, shippingFee: fee, giftVariantId: c.giftVariantId };
    default: return { ok: false, error: "This coupon can't be used" };
  }
}

/** Normalise what the customer typed: " welcome 100 " → "WELCOME100". */
export const normalizeCode = (s: string) => s.replace(/\s+/g, "").toUpperCase();
