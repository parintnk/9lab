import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_POPUP } from "./content-core.ts";
import { DEFAULT_NOTICE, parseSettings, ratesProblem } from "./settings-core.ts";
import { DEFAULT_RATES } from "./shop.ts";

test("parseSettings: empty table → defaults", () => {
  assert.deepEqual(parseSettings({}), { rates: DEFAULT_RATES, purchaseNotice: DEFAULT_NOTICE, announcement: [], popup: DEFAULT_POPUP, social: { instagram: "", line: "" }, popular: [] });
});

test("parseSettings: stored values are used", () => {
  const s = parseSettings({ shipping: { freeMin: 2000, cvs_711: 80, home: 0 }, purchase_notice: "Read the guide.\nThanks!" });
  assert.deepEqual(s.rates, { freeMin: 2000, fee: { cvs_711: 80, home: 0 } });
  assert.equal(s.purchaseNotice, "Read the guide.\nThanks!");
});

test("parseSettings: bad or out-of-range fields fall back one by one, never throw", () => {
  const s = parseSettings({ shipping: { freeMin: -5, cvs_711: "80", home: 1.5 }, purchase_notice: 42 });
  assert.deepEqual(s.rates, DEFAULT_RATES);
  assert.equal(s.purchaseNotice, DEFAULT_NOTICE);
  assert.deepEqual(parseSettings({ shipping: { freeMin: 3000, cvs_711: 99999999 } }).rates, { freeMin: 3000, fee: DEFAULT_RATES.fee });
  for (const junk of [null, "x", 5, [], { shipping: null }, { shipping: "nope" }]) assert.deepEqual(parseSettings(junk as never).rates, DEFAULT_RATES);
  assert.equal(parseSettings({ purchase_notice: "   " }).purchaseNotice, DEFAULT_NOTICE);
  assert.equal(parseSettings({ purchase_notice: "x".repeat(5000) }).purchaseNotice.length, 2000);
});

test("ratesProblem: bounds and whole numbers", () => {
  assert.equal(ratesProblem({ cvs_711: 60, home: 100, freeMin: 1500 }), null);
  assert.equal(ratesProblem({ cvs_711: 0, home: 0, freeMin: 1 }), null);
  for (const bad of [{ cvs_711: -1, home: 100, freeMin: 1500 }, { cvs_711: 60, home: 10_001, freeMin: 1500 }, { cvs_711: 60.5, home: 100, freeMin: 1500 },
    { cvs_711: 60, home: 100, freeMin: 0 }, { cvs_711: 60, home: 100, freeMin: 1_000_001 }, { cvs_711: NaN, home: 100, freeMin: 1500 }]) assert.ok(ratesProblem(bad), JSON.stringify(bad));
});

test("parseSettings: popular searches are trimmed, de-duplicated and capped", () => {
  const items = [" serum ", "serum", "", 5, ...Array.from({ length: 12 }, (_, i) => `t${i}`)];
  const p = parseSettings({ popular: { items } }).popular;
  assert.equal(p.length, 8);
  assert.deepEqual(p.slice(0, 3), ["serum", "5", "t0"].slice(0, 1).concat(["t0", "t1"]));
});
