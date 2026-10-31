import assert from "node:assert/strict";
import { test } from "node:test";
import { dealOffs, lineTotal, orderRows } from "./addon-core.ts";

const deals = new Map([[10, 49], [11, 99]]);

test("a deal needs another, non-deal line in the cart", () => {
  assert.equal(dealOffs([{ variantId: 10, qty: 1, price: 90 }], deals).size, 0);
  assert.equal(dealOffs([{ variantId: 10, qty: 1, price: 90 }, { variantId: 11, qty: 1, price: 180 }], deals).size, 0); // two deals alone
  assert.equal(dealOffs([{ variantId: 10, qty: 1, price: 90 }, { variantId: 1, qty: 1, price: 980 }], deals).get(10), 41);
  assert.equal(dealOffs([{ variantId: 10, qty: 1, price: 90 }, { variantId: 1, qty: 0, price: 980 }], deals).size, 0); // the other line is empty
});

test("two deals plus a normal item: both discounted", () => {
  const o = dealOffs([{ variantId: 10, qty: 1, price: 90 }, { variantId: 11, qty: 1, price: 180 }, { variantId: 1, qty: 1, price: 980 }], deals);
  assert.equal(o.get(10), 41);
  assert.equal(o.get(11), 81);
});

test("a deal at or above the normal price, or zero, never applies", () => {
  const bad = new Map([[10, 90], [11, 0], [12, 500]]);
  const lines = [{ variantId: 10, qty: 1, price: 90 }, { variantId: 11, qty: 1, price: 180 }, { variantId: 12, qty: 1, price: 300 }, { variantId: 1, qty: 1, price: 980 }];
  assert.equal(dealOffs(lines, bad).size, 0);
});

test("lineTotal and orderRows: one discounted unit, the rest full price", () => {
  const l = { price: 90, qty: 3, dealOff: 41 };
  assert.equal(lineTotal(l), 90 * 3 - 41);
  assert.equal(lineTotal({ price: 90, qty: 3 }), 270);
  const rows = orderRows(l);
  assert.deepEqual(rows, [{ price: 49, qty: 1, deal: true }, { price: 90, qty: 2, deal: false }]);
  assert.equal(rows.reduce((t, r) => t + r.price * r.qty, 0), lineTotal(l));
  assert.deepEqual(orderRows({ price: 90, qty: 1, dealOff: 41 }), [{ price: 49, qty: 1, deal: true }]);
  assert.deepEqual(orderRows({ price: 90, qty: 2 }), [{ price: 90, qty: 2, deal: false }]);
});
