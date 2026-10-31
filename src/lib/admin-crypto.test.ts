import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, hashToken, lockedOut, newSessionToken, passwordProblem, verifyPassword } from "./admin-crypto.ts";

test("password: right one verifies, wrong one and garbage don't; salts differ", async () => {
  const h = await hashPassword("correct horse battery");
  assert.ok(await verifyPassword("correct horse battery", h));
  assert.equal(await verifyPassword("correct horse batterY", h), false);
  assert.equal(await verifyPassword("x", "not-a-hash"), false);
  assert.notEqual(h, await hashPassword("correct horse battery"));
});

test("password policy: minimum length", () => {
  assert.ok(passwordProblem("short"));
  assert.equal(passwordProblem("a".repeat(12)), null);
});

test("session token: unique, stored only as a hash", () => {
  const a = newSessionToken();
  assert.notEqual(a, newSessionToken());
  assert.match(hashToken(a), /^[0-9a-f]{64}$/);
  assert.notEqual(hashToken(a), a);
});

test("lockout: 5 fails per email or 20 per IP", () => {
  assert.equal(lockedOut(4, 19), false);
  assert.equal(lockedOut(5, 0), true);
  assert.equal(lockedOut(0, 20), true);
});
