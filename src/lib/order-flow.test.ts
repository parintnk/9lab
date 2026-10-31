import assert from "node:assert/strict";
import { test } from "node:test";
import { canCancel, canCancelByCustomer, canDecideReturn, canMove, canReceiveReturn, canRequestReturn, escapeLike, isExpiredUnpaid, UNPAID_EXPIRY_HOURS, nextStatuses, ORDER_NUMBER, parseOrderQuery } from "./order-flow.ts";

test("nextStatuses: forward only, skipping allowed, terminal states have none", () => {
  assert.deepEqual(nextStatuses("paid"), ["preparing", "shipping", "arrived", "picked_up"]);
  assert.deepEqual(nextStatuses("shipping"), ["arrived", "picked_up"]);
  assert.deepEqual(nextStatuses("picked_up"), []);
  for (const s of ["pending_payment", "cancelled", "returned", "nonsense"]) assert.deepEqual(nextStatuses(s), []);
});

test("canMove: never backwards, never sideways", () => {
  assert.ok(canMove("paid", "shipping"));
  assert.equal(canMove("shipping", "paid"), false);
  assert.equal(canMove("shipping", "shipping"), false);
  assert.equal(canMove("pending_payment", "paid"), false); // only a verified payment can do that
  assert.equal(canMove("paid", "cancelled"), false);        // cancelling has its own path
});

test("canCancel: only before the parcel leaves", () => {
  for (const s of ["pending_payment", "paid", "preparing"]) assert.ok(canCancel(s), s);
  for (const s of ["shipping", "arrived", "picked_up", "cancelled", "returned"]) assert.equal(canCancel(s), false, s);
});

test("parseOrderQuery: sane defaults for bad input", () => {
  assert.deepEqual(parseOrderQuery({}), { tab: "all", q: "", page: 1 });
  assert.deepEqual(parseOrderQuery({ status: "to_ship", q: "  chen ", page: "3" }), { tab: "to_ship", q: "chen", page: 3 });
  assert.deepEqual(parseOrderQuery({ status: "drop table", page: "-4" }), { tab: "all", q: "", page: 1 });
  assert.equal(parseOrderQuery({ page: "2.5" }).page, 1);
  assert.equal(parseOrderQuery({ page: "99999999" }).page, 1);
  assert.equal(parseOrderQuery({ q: "x".repeat(500) }).q.length, 60);
  assert.deepEqual(parseOrderQuery({ status: ["refund", "paid"], page: ["2"] }), { tab: "refund", q: "", page: 2 });
});

test("escapeLike: wildcards match literally", () => {
  assert.equal(escapeLike("100%_off\\"), "100\\%\\_off\\\\");
  assert.equal(escapeLike("plain"), "plain");
});

test("order number format", () => {
  assert.ok(ORDER_NUMBER.test("9L26103079188"));
  assert.ok(ORDER_NUMBER.test("9LDEMO0029"));
  for (const bad of ["", "9L", "../x", "9L26103079188; drop", "9l26103079188"]) assert.equal(ORDER_NUMBER.test(bad), false, bad);
});

test("returns: ask once after the parcel left, decide while requested, receive only once approved", () => {
  for (const s of ["arrived", "picked_up"]) assert.ok(canRequestReturn(s, null), s);
  for (const s of ["pending_payment", "paid", "preparing", "shipping", "cancelled", "returned"]) assert.equal(canRequestReturn(s, null), false, s);
  for (const r of ["requested", "approved", "rejected"]) assert.equal(canRequestReturn("arrived", r), false, r); // one request per order
  assert.ok(canDecideReturn("requested"));
  for (const r of [null, "approved", "rejected"]) assert.equal(canDecideReturn(r), false, String(r));
  assert.ok(canReceiveReturn("picked_up", "approved"));
  assert.equal(canReceiveReturn("returned", "approved"), false); // pressed twice
  for (const r of [null, "requested", "rejected"]) assert.equal(canReceiveReturn("arrived", r), false, String(r));
  assert.equal(parseOrderQuery({ status: "returns" }).tab, "returns");
});

test("canCancelByCustomer: paid or preparing only", () => {
  for (const s of ["paid", "preparing"]) assert.ok(canCancelByCustomer(s), s);
  for (const s of ["pending_payment", "shipping", "arrived", "picked_up", "cancelled", "returned"]) assert.equal(canCancelByCustomer(s), false, s);
});

test("isExpiredUnpaid: only unpaid orders, only after the limit", () => {
  const now = new Date("2026-11-01T12:00:00Z"), ago = (h: number) => new Date(now.getTime() - h * 3_600_000);
  assert.equal(isExpiredUnpaid("pending_payment", ago(UNPAID_EXPIRY_HOURS - 1), now), false);
  assert.equal(isExpiredUnpaid("pending_payment", ago(UNPAID_EXPIRY_HOURS), now), true);
  assert.equal(isExpiredUnpaid("pending_payment", ago(24 * 30), now), true);
  for (const s of ["paid", "preparing", "cancelled", "returned"]) assert.equal(isExpiredUnpaid(s, ago(24 * 30), now), false);
});
