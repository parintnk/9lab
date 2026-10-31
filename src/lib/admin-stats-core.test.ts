import assert from "node:assert/strict";
import { test } from "node:test";
import { COUNTED, hoursSince, parseRange, pctChange, splitPeriods, sumBy } from "./admin-stats-core.ts";

test("pctChange: growth, decline, zero baseline", () => {
  assert.equal(pctChange(150, 100), 50);
  assert.equal(pctChange(75, 100), -25);
  assert.equal(pctChange(1, 3), -66.7);
  assert.equal(pctChange(0, 0), 0);
  assert.equal(pctChange(5, 0), null); // can't express as a percentage
});

test("splitPeriods: last N days are current, the N before are previous", () => {
  const s = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(splitPeriods(s, 3), { previous: [1, 2, 3], current: [4, 5, 6] });
  assert.equal(sumBy([{ v: 2 }, { v: 3 }], (r) => r.v), 5);
});

test("parseRange: only 7 / 30 / 90, default 30", () => {
  assert.equal(parseRange("7"), 7);
  assert.equal(parseRange("90"), 90);
  assert.equal(parseRange("1000"), 30);
  assert.equal(parseRange(undefined), 30);
});

test("pending / cancelled / returned never count as sales", () => {
  for (const s of ["pending_payment", "cancelled", "returned"]) assert.equal((COUNTED as readonly string[]).includes(s), false);
  assert.equal(COUNTED.length, 5);
});

test("hoursSince", () => {
  const now = new Date("2026-10-30T12:00:00Z");
  assert.equal(hoursSince(new Date("2026-10-30T08:30:00Z"), now), 3);
  assert.equal(hoursSince(null, now), null);
});
