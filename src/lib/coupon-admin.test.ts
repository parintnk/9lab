import assert from "node:assert/strict";
import { test } from "node:test";
import { couponProblem, couponStatus, couponSummary, dateToTaipeiInput, normalizeInput, parseCouponQuery, taipeiInputToDate, type CouponInput } from "./coupon-admin.ts";

const ok: CouponInput = { code: "WELCOME100", title: "Welcome gift", kind: "amount", value: 100, maxDiscount: null, minSpend: 1000, shippingOnly: null, giftVariantId: null, claimable: true, startsAt: null, endsAt: null, active: true };
const with_ = (o: Partial<CouponInput>): CouponInput => ({ ...ok, ...o });

test("couponProblem: a good coupon of each type passes", () => {
  assert.equal(couponProblem(ok), null);
  assert.equal(couponProblem(with_({ kind: "percent", value: 15, maxDiscount: 300 })), null);
  assert.equal(couponProblem(with_({ kind: "percent", value: 100, maxDiscount: null })), null);
  assert.equal(couponProblem(with_({ kind: "shipping", value: 0, shippingOnly: "cvs_711" })), null);
  assert.equal(couponProblem(with_({ kind: "gift", giftVariantId: 6 })), null);
});

test("couponProblem: code format", () => {
  for (const code of ["", "AB", "welcome", "WELCOME 100", "-WELCOME", "A".repeat(33), "WÉLCOME", "X;DROP"]) assert.ok(couponProblem(with_({ code })), code);
  for (const code of ["ABC", "A-B_C-1", "A".repeat(32)]) assert.equal(couponProblem(with_({ code })), null, code);
});

test("couponProblem: amount / percent / gift bounds", () => {
  for (const value of [0, -1, 1.5, 100_001, NaN]) assert.ok(couponProblem(with_({ value })), `amount ${value}`);
  for (const value of [0, 101, 12.5]) assert.ok(couponProblem(with_({ kind: "percent", value })), `percent ${value}`);
  assert.ok(couponProblem(with_({ kind: "percent", value: 10, maxDiscount: 0 })));
  assert.ok(couponProblem(with_({ kind: "percent", value: 10, maxDiscount: 2.5 })));
  assert.ok(couponProblem(with_({ kind: "gift", giftVariantId: null })));
  assert.ok(couponProblem(with_({ kind: "gift", giftVariantId: 0 })));
});

test("couponProblem: spend, title, shipping method, dates", () => {
  assert.ok(couponProblem(with_({ minSpend: -1 }))); assert.ok(couponProblem(with_({ minSpend: 1_000_001 }))); assert.equal(couponProblem(with_({ minSpend: 0 })), null);
  assert.ok(couponProblem(with_({ title: "   " }))); assert.ok(couponProblem(with_({ title: "x".repeat(61) })));
  assert.ok(couponProblem(with_({ shippingOnly: "pigeon" as never })));
  const a = new Date("2026-11-01T00:00:00Z"), b = new Date("2026-11-30T00:00:00Z");
  assert.equal(couponProblem(with_({ startsAt: a, endsAt: b })), null);
  assert.ok(couponProblem(with_({ startsAt: b, endsAt: a })));
  assert.ok(couponProblem(with_({ startsAt: a, endsAt: a })));
  assert.equal(couponProblem(with_({ startsAt: null, endsAt: a })), null);
  assert.ok(couponProblem(with_({ kind: "mystery" as never })));
});

test("normalizeInput: fields that don't belong to the type are cleared", () => {
  assert.deepEqual(normalizeInput(with_({ kind: "shipping", value: 50, maxDiscount: 99, giftVariantId: 3, title: " Hi " })), { ...ok, kind: "shipping", value: 0, maxDiscount: null, giftVariantId: null, title: "Hi" });
  assert.equal(normalizeInput(with_({ kind: "amount", maxDiscount: 99 })).maxDiscount, null);
  assert.equal(normalizeInput(with_({ kind: "percent", value: 10, maxDiscount: 99 })).maxDiscount, 99);
  assert.equal(normalizeInput(with_({ kind: "gift", giftVariantId: 3, value: 7 })).giftVariantId, 3);
});

test("couponStatus", () => {
  const now = new Date("2026-11-15T00:00:00Z");
  const d = (s: string) => new Date(s);
  assert.equal(couponStatus({ active: true, startsAt: null, endsAt: null }, now), "active");
  assert.equal(couponStatus({ active: false, startsAt: null, endsAt: null }, now), "inactive");
  assert.equal(couponStatus({ active: false, startsAt: d("2027-01-01"), endsAt: null }, now), "inactive"); // switched off wins
  assert.equal(couponStatus({ active: true, startsAt: d("2026-12-01"), endsAt: null }, now), "scheduled");
  assert.equal(couponStatus({ active: true, startsAt: null, endsAt: d("2026-11-01") }, now), "expired");
  assert.equal(couponStatus({ active: true, startsAt: d("2026-11-01"), endsAt: d("2026-11-30") }, now), "active");
});

test("couponSummary", () => {
  assert.equal(couponSummary({ kind: "amount", value: 100, maxDiscount: null }), "NT$100 off");
  assert.equal(couponSummary({ kind: "percent", value: 15, maxDiscount: 300 }), "15% off, max NT$300");
  assert.equal(couponSummary({ kind: "percent", value: 15, maxDiscount: null }), "15% off");
  assert.equal(couponSummary({ kind: "shipping", value: 0, maxDiscount: null }), "Free shipping");
  assert.equal(couponSummary({ kind: "gift", value: 0, maxDiscount: null }), "Free gift");
});

test("Taipei time: 09:30 in Taipei is 01:30 UTC, and it round-trips", () => {
  assert.equal(taipeiInputToDate("2026-11-01T09:30")?.toISOString(), "2026-11-01T01:30:00.000Z");
  assert.equal(taipeiInputToDate("2026-11-01T00:00")?.toISOString(), "2026-10-31T16:00:00.000Z"); // crosses midnight backwards
  assert.equal(taipeiInputToDate("2026-12-31T23:59")?.toISOString(), "2026-12-31T15:59:00.000Z");
  for (const s of ["2026-11-01T09:30", "2026-01-01T00:00", "2026-12-31T23:59", "2028-02-29T12:00"]) assert.equal(dateToTaipeiInput(taipeiInputToDate(s)), s, s);
  assert.equal(dateToTaipeiInput(new Date("2026-10-31T16:00:00Z")), "2026-11-01T00:00");
  assert.equal(dateToTaipeiInput(null), "");
});

test("Taipei time: garbage and impossible dates are refused", () => {
  for (const s of ["", "2026-11-01", "2026-11-01 09:30", "2026-13-01T09:30", "2026-02-31T09:30", "2026-11-01T25:00", "2026-11-01T09:61", "nope", "2027-02-29T10:00"]) assert.equal(taipeiInputToDate(s), null, s);
});

test("parseCouponQuery", () => {
  assert.deepEqual(parseCouponQuery({}), { tab: "all", q: "" });
  assert.deepEqual(parseCouponQuery({ status: "expired", q: " free " }), { tab: "expired", q: "free" });
  assert.deepEqual(parseCouponQuery({ status: "x" }), { tab: "all", q: "" });
});
