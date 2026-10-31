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
  assert.deepEqual(parseStoreReturn(j), { id: "131386", name: "A", addr: "B", tel: "02", token: "S0123" });
  assert.equal(parseStoreReturn(JSON.stringify({ Status: "SUCCESS", Result: j }))?.id, "131386");
  assert.equal(parseStoreReturn("StoreID=1&StoreName=X&StoreAddr=Y")?.name, "X");
  assert.equal(parseStoreReturn(JSON.stringify({ StoreName: "A" })), null);
  assert.equal(parseStoreReturn("garbage"), null);
});

test("pickup cap matches the manual", () => assert.equal(CVS_MAX, 20000));

import { createShipmentParams, getShipmentNoParams, lgsErrorText, localMobile, parseShipmentNo, printLabelParams } from "./logistics-core.ts";

test("localMobile: +886 → 10-digit local number", () => {
  assert.equal(localMobile("+886912345678"), "0912345678");
  assert.equal(localMobile("0912 345 678"), "0912345678");
});

test("createShipmentParams: pickup-only (TradeType 3), limits from the manual", () => {
  const p = createShipmentParams({ number: "9L26103112345", total: 560, name: "N".repeat(30), phone: "+886912345678", email: "a@b.co", storeId: "131386", notifyUrl: "https://x.tw/api/newebpay/logistics", itemDesc: "x".repeat(200), lgsType: "C2C", shipType: "1", timeStamp: 1700000000 });
  assert.equal(p.TradeType, 3); assert.equal(p.UserTel, "0912345678"); assert.equal(p.Amt, 560); assert.equal(p.StoreID, "131386");
  assert.equal(p.UserName.length, 20); assert.equal(p.ItemDesc.length, 100); assert.equal(p.LgsType, "C2C"); assert.equal(p.ShipType, "1");
  assert.equal(p.MerchantOrderNo, "9L26103112345");
});

test("order-number arrays are JSON and capped (10 shipping numbers, 18 labels)", () => {
  assert.equal(getShipmentNoParams(["A"], 1).MerchantOrderNo, '["A"]');
  assert.equal(JSON.parse(getShipmentNoParams(Array.from({ length: 15 }, (_, i) => `O${i}`), 1).MerchantOrderNo).length, 10);
  assert.equal(JSON.parse(printLabelParams(Array.from({ length: 25 }, (_, i) => `O${i}`), "C2C", "1", 1).MerchantOrderNo).length, 18);
});

test("error codes are explained; unknown ones keep the raw code", () => {
  assert.match(lgsErrorText("1114"), /Prepaid balance/);
  assert.match(lgsErrorText("4103"), /HashKey/);
  assert.equal(lgsErrorText("9999", "odd"), "9999: odd");
});

test("parseShipmentNo reads SUCCESS or ERROR entries (array or object)", () => {
  assert.deepEqual(parseShipmentNo({ SUCCESS: [{ MerchantOrderNo: "A", LgsNo: "C2C123", StorePrintNo: "K99", ErrorCode: "SUCCESS" }], ERROR: [] }), { lgsNo: "C2C123", printNo: "K99" });
  assert.deepEqual(parseShipmentNo({ SUCCESS: { LgsNo: "L1" } }), { lgsNo: "L1", printNo: "" });
  assert.match((parseShipmentNo({ SUCCESS: [], ERROR: [{ MerchantOrderNo: "A", ErrorCode: "1116" }] }) as { error: string }).error, /^1116/);
  assert.match((parseShipmentNo({}) as { error: string }).error, /^1115/);
});

import { parseStatusPush, statusEffect } from "./logistics-core.ts";

test("statusEffect: only forward moves, problems flagged, neutral states just shown", () => {
  assert.deepEqual(statusEffect("2"), { move: "shipping" });
  assert.deepEqual(statusEffect("4"), { move: "shipping" });
  assert.deepEqual(statusEffect("5"), { move: "arrived" });
  assert.deepEqual(statusEffect("6"), { move: "picked_up" });
  assert.deepEqual(statusEffect("0_1"), {}); assert.deepEqual(statusEffect("1"), {});
  for (const r of ["0_2", "0_3", "3", "11", "-1", "-2", "-3", "-4", "-5", "-6", "-7", "-9", "-10", "-11", "10", "12", "13", "14", "15", "16", "999"]) assert.deepEqual(statusEffect(r), { problem: true }, r);
});

test("parseStatusPush reads the push body (JSON, nested, query string) and Taipei event time", () => {
  const j = JSON.stringify({ LgsType: "C2C", MerchantOrderNo: "9L1", LgsNo: "C2C1", TradeType: 3, ShipType: 1, RetId: "5", RetString: "Arrived at store", EventTime: "2026-10-31 12:00:00" });
  const p = parseStatusPush(j)!;
  assert.deepEqual([p.number, p.retId, p.text, p.lgsNo], ["9L1", "5", "Arrived at store", "C2C1"]);
  assert.equal(p.at?.toISOString(), "2026-10-31T04:00:00.000Z");
  assert.equal(parseStatusPush(JSON.stringify({ RetId: 6, MerchantOrderNo: "9L2" }))?.retId, "6");
  assert.equal(parseStatusPush("MerchantOrderNo=9L3&RetId=-9&RetString=x")?.retId, "-9");
  assert.equal(parseStatusPush(JSON.stringify({ RetId: "5" })), null);
  assert.equal(parseStatusPush(JSON.stringify({ MerchantOrderNo: "9L1" })), null);
  assert.equal(parseStatusPush("garbage"), null);
  assert.equal(parseStatusPush(JSON.stringify({ MerchantOrderNo: "9L1", RetId: "5", EventTime: "not a date" }))?.at, null);
});

import { parseShipmentNos } from "./logistics-core.ts";

test("parseShipmentNos: per order number, SUCCESS and ERROR mixed, array or object", () => {
  const m = parseShipmentNos({
    SUCCESS: [{ MerchantOrderNo: "A", LgsNo: "C2C1", StorePrintNo: "K1", ErrorCode: "SUCCESS" }, { MerchantOrderNo: "B", LgsNo: "C2C2", StorePrintNo: "K2" }],
    ERROR: [{ MerchantOrderNo: "C", ErrorCode: "1116" }, { MerchantOrderNo: "D", ErrorCode: "1109" }],
  });
  assert.deepEqual(m.get("A"), { lgsNo: "C2C1", printNo: "K1" }); assert.deepEqual(m.get("B"), { lgsNo: "C2C2", printNo: "K2" });
  assert.match((m.get("C") as { error: string }).error, /^1116/); assert.match((m.get("D") as { error: string }).error, /^1109/);
  assert.equal(m.get("E"), undefined);
  assert.deepEqual(parseShipmentNos({ SUCCESS: { MerchantOrderNo: "A", LgsNo: "L" } }).get("A"), { lgsNo: "L", printNo: "" });
  assert.equal(parseShipmentNos({}).size, 0);
  assert.match((parseShipmentNos({ SUCCESS: [{ MerchantOrderNo: "A" }] }).get("A") as { error: string }).error, /^1115/); // listed but no number
});
