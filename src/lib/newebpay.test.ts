import { test } from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv } from "node:crypto";
import { encrypt, open, sha } from "./newebpay.ts";

const k = { key: "12345678901234567890123456789012", iv: "1234567890123456" };

test("notify payload: verifies sha and decrypts", () => {
  const body = { Status: "SUCCESS", Message: "ok", Result: { MerchantOrderNo: "9L2610300001", Amt: 3350, TradeNo: "T1" } };
  const c = createCipheriv("aes-256-cbc", k.key, k.iv);
  const info = c.update(JSON.stringify(body), "utf8", "hex") + c.final("hex");
  assert.deepEqual(open(info, sha(info, k), k), body);
  assert.throws(() => open(info, sha(info, k).replace(/^./, "X"), k), /mismatch/);
  assert.throws(() => open(info, "short", k), /mismatch/);
});

test("request TradeInfo is the encrypted query string", () => {
  const info = encrypt({ Amt: 100, ItemDesc: "a b&c" }, k);
  const d = createDecipheriv("aes-256-cbc", k.key, k.iv);
  assert.equal(d.update(info, "hex", "utf8") + d.final("utf8"), "Amt=100&ItemDesc=a+b%26c");
});

test("matches the official MPG manual example (NDNF-1.2.6 §4.1.1–4.1.2)", () => {
  const m = { key: "Fs5cX1TGqYM2PpdbE14a9H83YQSQF5jn", iv: "C6AcmfqJILwgnhIP" };
  const info = encrypt({
    MerchantID: "MS127874575", RespondType: "String", TimeStamp: 1695795410, Version: "2.0", MerchantOrderNo: "Vanespl_ec_1695795410",
    Amt: 30, ItemDesc: "test", NotifyURL: "https://webhook.site/d4db5ad1-2278-466a-9d66-78585c0dbadb",
  }, m);
  assert.equal(info, "f79eac33c4f3245d58f17b544c5d38b09457a6d77e77bae6f10fcc7236fe153ccef1a80001c0746afc063a7570f80ad970d8a32c72332c9ec5547410188007876bdca2bafa52d07d31b6b183f2204d6e4feee6d245e286ab198cf95422ad5843c7696fc943cbb65979ad207607d4b5d97dac4a90ccd5e7a37adb7d7062e838be09d94e8c5dfa145c048e17feabe58c2e310792f0f50f5af32961ffb07ff6649ae1021ad558242551de5f09316e3182e198775e5d1ad5b66a70be290004de750fa85d86b0c2f087b40005d89e048be2ab6fd83f1c522494c093426a10a1f73fe4");
  assert.equal(sha(info, m), "84E4D9F96537E029F8450BE1E759080F9AF6995921B7F6F9AAFDDD2C36E7B287");
});
