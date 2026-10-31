import { encrypt, sha, decryptHex, hashOk } from "./newebpay";
import { parseStoreReturn, storeMapParams } from "./logistics-core";

// NewebPay logistics (7-ELEVEN pickup). OFF unless NEWEBPAY_LOGISTICS=1: then the old CVSCOM flow (store picked on the payment page) stays.
export const logisticsOn = () => process.env.NEWEBPAY_LOGISTICS === "1";
const cfg = () => ({ lgsType: process.env.NEWEBPAY_LGS_TYPE ?? "C2C", shipType: process.env.NEWEBPAY_LGS_SHIP ?? "1" }); // C2C 店到店, 1 = 7-ELEVEN
// ponytail: test host is https://ccore.newebpay.com/API/Logistic (same host family as NEWEBPAY_GATEWAY)
export const lgsUrl = (api: string) => `${process.env.NEWEBPAY_LOGISTICS_URL ?? "https://core.newebpay.com/API/Logistic"}/${api}`;

const envelope = (params: Record<string, string | number>) => {
  const EncryptData_ = encrypt(params);
  return { UID_: process.env.NEWEBPAY_MERCHANT_ID!, EncryptData_, HashData_: sha(EncryptData_), Version_: "1.0", RespondType_: "JSON" };
};

/** The form the browser POSTs to NewebPay's store map (the shopper picks a store there and is sent back to ReturnURL). */
export function storeMapForm(token: string, returnUrl: string) {
  return { action: lgsUrl("storeMap"), fields: envelope(storeMapParams({ token, returnUrl, ...cfg(), timeStamp: Math.floor(Date.now() / 1000) })) };
}

/** Verify + decrypt what NewebPay posted back to the store ReturnURL. Null when forged or unreadable. */
export function readStoreReturn(form: FormData) {
  const enc = String(form.get("EncryptData") ?? form.get("EncryptData_") ?? ""), hash = String(form.get("HashData") ?? form.get("HashData_") ?? "");
  if (!enc || !hash || !hashOk(enc, hash)) return null;
  try { return parseStoreReturn(decryptHex(enc)); } catch { return null; }
}
