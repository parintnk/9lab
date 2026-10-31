import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateCoupon, normalizeCode, type CouponRule } from "./coupons.ts";

const base: CouponRule = { kind: "amount", value: 100, maxDiscount: null, minSpend: 1000, shippingOnly: null, startsAt: null, endsAt: null, active: true, giftVariantId: null };
const run = (c: Partial<CouponRule>, subtotal: number, shipping: "cvs_711" | "home" = "cvs_711", giftInStock = true) =>
  evaluateCoupon({ ...base, ...c }, { subtotal, shipping, giftInStock }, new Date("2026-10-30"));

test("amount: capped at subtotal, needs minSpend", () => {
  assert.deepEqual(run({}, 1200), { ok: true, discount: 100, shippingFee: 60, giftVariantId: null });
  assert.deepEqual(run({ value: 5000, minSpend: 0 }, 300), { ok: true, discount: 300, shippingFee: 60, giftVariantId: null });
  assert.equal(run({}, 999).ok, false);
});

test("percent: rounds down, capped by maxDiscount", () => {
  assert.equal((run({ kind: "percent", value: 15, minSpend: 0 }, 999) as { discount: number }).discount, 149);
  assert.equal((run({ kind: "percent", value: 15, maxDiscount: 300, minSpend: 0 }, 5000) as { discount: number }).discount, 300);
});

test("free-shipping coupon only works for its shipping method", () => {
  const c = { kind: "shipping", minSpend: 0, shippingOnly: "cvs_711" };
  assert.deepEqual(run(c, 500), { ok: true, discount: 0, shippingFee: 0, giftVariantId: null });
  assert.equal(run(c, 500, "home").ok, false);
});

test("gift needs stock; shipping still follows the NT$1,500 rule", () => {
  const c = { kind: "gift", minSpend: 0, giftVariantId: 7 };
  assert.deepEqual(run(c, 2000, "home"), { ok: true, discount: 0, shippingFee: 0, giftVariantId: 7 });
  assert.equal(run(c, 500, "home", false).ok, false);
});

test("expired / not started / inactive are rejected", () => {
  assert.equal(run({ endsAt: new Date("2026-10-01") }, 2000).ok, false);
  assert.equal(run({ startsAt: new Date("2026-12-01") }, 2000).ok, false);
  assert.equal(run({ active: false }, 2000).ok, false);
});

test("normalizeCode", () => assert.equal(normalizeCode(" welcome 100 "), "WELCOME100"));

test("the shipping fee in the result follows the store's own rates", () => {
  const rates = { freeMin: 2000, fee: { cvs_711: 80, home: 120 } };
  const at = (subtotal: number, shipping: "cvs_711" | "home", c: Partial<CouponRule> = {}) =>
    evaluateCoupon({ ...base, minSpend: 0, ...c }, { subtotal, shipping, rates }, new Date("2026-10-30"));
  assert.deepEqual(at(1800, "home"), { ok: true, discount: 100, shippingFee: 120, giftVariantId: null });
  assert.deepEqual(at(1999, "cvs_711"), { ok: true, discount: 100, shippingFee: 80, giftVariantId: null });
  assert.deepEqual(at(2000, "home"), { ok: true, discount: 100, shippingFee: 0, giftVariantId: null });
  assert.deepEqual(at(500, "home", { kind: "shipping" }), { ok: true, discount: 0, shippingFee: 0, giftVariantId: null });
});
