import assert from "node:assert/strict";
import { test } from "node:test";
import { pointsFor, shippingFee, withPrices } from "./shop.ts";

const p = (variantId: number, stock: number) =>
  ({ variantId, productId: 1, qty: 1, stock, price: 100, compareAtPrice: null, slug: "s", productName: "n", variantName: "v", image: null, dealOff: 0 });

test("withPrices: qty from cart, capped at stock, unknown ids dropped, cart order kept", () => {
  const out = withPrices([{ variantId: 2, qty: 5 }, { variantId: 1, qty: 9 }, { variantId: 3, qty: 1 }], [p(1, 4), p(2, 10)]);
  assert.deepEqual(out.map((l) => [l.variantId, l.qty]), [[2, 5], [1, 4]]);
});

test("pointsFor: 1 per NT$100, rounded down", () => {
  assert.equal(pointsFor(3520), 35);
  assert.equal(pointsFor(99), 0);
});

test("shipping is free from NT$1,500 by default", () => {
  assert.equal(shippingFee("cvs_711", 1499), 60);
  assert.equal(shippingFee("home", 1499), 100);
  assert.equal(shippingFee("home", 1500), 0);
});

test("shipping follows the store's own rates", () => {
  const rates = { freeMin: 2000, fee: { cvs_711: 80, home: 120 } };
  assert.equal(shippingFee("cvs_711", 1999, rates), 80);
  assert.equal(shippingFee("home", 1999, rates), 120);
  assert.equal(shippingFee("home", 2000, rates), 0);
  assert.equal(shippingFee("cvs_711", 1500, rates), 80); // the old threshold no longer frees it
  assert.equal(shippingFee("home", 500, { freeMin: 1, fee: { cvs_711: 0, home: 0 } }), 0);
});
