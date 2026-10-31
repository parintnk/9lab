import assert from "node:assert/strict";
import { test } from "node:test";
import { CVS_MAX, parseStoreReturn, signStore, STORE_TTL_MS, storeMapParams, verifyStore } from "./logistics-core.ts";

const S = { id: "131386", name: "Zhongxiao 7-ELEVEN", addr: "Taipei City Zhongzheng Dist. Zhongxiao E. Rd. 1", tel: "02-1234" };

test("signed store cookie: round trip, tampering, wrong secret, expiry", () => {
  const c = signStore(S, "secret-a", 1000);
  assert.deepEqual(verifyStore(c, "secret-a", 1000 + 5), S);
  assert.equal(verifyStore(c, "secret-b", 1005), null);
  const [body, mac] = c.split(".");
  const forged = Buffer.from(JSON.stringify({ ...S, id: "999999", exp: 1e15 })).toString("base64url");
  assert.equal(verifyStore(`${forged}.${mac}`, "secret-a", 1005), null);
  assert.equal(verifyStore(`${body}.x${mac}`, "secret-a", 1005), null);
  assert.equal(verifyStore(c, "secret-a", 1000 + STORE_TTL_MS + 1), null);
  for (const bad of [undefined, "", "abc", "a.b", "."]) assert.equal(verifyStore(bad, "secret-a", 1005), null);
});

test("storeMapParams carries what the manual lists", () => {
  const p = storeMapParams({ token: "S0123", returnUrl: "https://x.tw/api/newebpay/store", lgsType: "C2C", shipType: "1", timeStamp: 1700000000 });
  assert.deepEqual(p, { MerchantOrderNo: "S0123", LgsType: "C2C", ShipType: "1", ReturnURL: "https://x.tw/api/newebpay/store", TimeStamp: 1700000000 });
  assert.equal(storeMapParams({ token: "S", returnUrl: "u", lgsType: "C2C", shipType: "1", timeStamp: 1, extra: "e" }).ExtraData, "e");
});

test("parseStoreReturn reads JSON, nested Result and query-string forms, rejects the rest", () => {
  const j = JSON.stringify({ LgsType: "C2C", ShipType: "1", MerchantOrderNo: "S0123", StoreName: "A", StoreTel: "02", StoreAddr: "B", StoreID: "131386" });
  assert.deepEqual(parseStoreReturn(j), { id: "131386", name: "A", addr: "B", tel: "02" });
  assert.equal(parseStoreReturn(JSON.stringify({ Status: "SUCCESS", Result: j }))?.id, "131386");
  assert.equal(parseStoreReturn("StoreID=1&StoreName=X&StoreAddr=Y")?.name, "X");
  assert.equal(parseStoreReturn(JSON.stringify({ StoreName: "A" })), null);
  assert.equal(parseStoreReturn("garbage"), null);
});

test("pickup cap matches the manual", () => assert.equal(CVS_MAX, 20000));
