import assert from "node:assert/strict";
import { test } from "node:test";
import { adjustmentReason, checkAdjustment, parseMemberQuery, walletState } from "./member-admin.ts";

test("checkAdjustment: whole non-zero numbers, within the limit, with a reason", () => {
  assert.deepEqual(checkAdjustment(10, 50, "  Late points  "), { ok: true, delta: 50, reason: "Late points" });
  for (const bad of [0, 1.5, NaN, "5", null, undefined, 10_001, -10_001]) assert.ok("error" in checkAdjustment(1_000_000, bad, "reason ok"), String(bad));
  assert.ok("error" in checkAdjustment(10, 5, "ab")); // reason too short
  assert.ok("error" in checkAdjustment(10, 5, "x".repeat(201)));
  assert.ok("error" in checkAdjustment(10, 5, 42));
  assert.deepEqual(checkAdjustment(0, 10_000, "Contest prize"), { ok: true, delta: 10_000, reason: "Contest prize" });
});

test("checkAdjustment: the balance never goes below 0, exactly 0 is fine", () => {
  assert.ok("error" in checkAdjustment(10, -11, "Fix mistake"));
  assert.match((checkAdjustment(1, -2, "Fix mistake") as { error: string }).error, /only has 1 point:/);
  assert.deepEqual(checkAdjustment(10, -10, "Fix mistake"), { ok: true, delta: -10, reason: "Fix mistake" });
  assert.ok("error" in checkAdjustment(0, -1, "Fix mistake"));
});

test("adjustmentReason names the admin", () => assert.equal(adjustmentReason("Lost points", "a@9lab.test"), "Admin adjustment: Lost points (by a@9lab.test)"));

test("walletState: used wins, then expired or switched off, else ready", () => {
  const now = new Date("2026-11-01T00:00:00Z"), past = new Date("2026-10-01T00:00:00Z"), future = new Date("2026-12-01T00:00:00Z");
  assert.equal(walletState({ usedAt: past, endsAt: past, active: false }, now), "Used");
  assert.equal(walletState({ usedAt: null, endsAt: past, active: true }, now), "Expired");
  assert.equal(walletState({ usedAt: null, endsAt: null, active: false }, now), "Expired");
  assert.equal(walletState({ usedAt: null, endsAt: future, active: true }, now), "Claimed");
  assert.equal(walletState({ usedAt: null, endsAt: null, active: true }, now), "Claimed");
});

test("parseMemberQuery cleans input", () => {
  assert.deepEqual(parseMemberQuery({}), { q: "", page: 1 });
  assert.deepEqual(parseMemberQuery({ q: "  0912  ", page: "3" }), { q: "0912", page: 3 });
  assert.equal(parseMemberQuery({ page: "-1" }).page, 1); assert.equal(parseMemberQuery({ page: "x" }).page, 1); assert.equal(parseMemberQuery({ q: "a".repeat(300) }).q.length, 100);
  assert.equal(parseMemberQuery({ q: ["a", "b"] }).q, "a");
});
