import { eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { order } from "@/db/schema";
import { encrypt, sha, decryptHex, hashOk } from "./newebpay";
import { canMove } from "./order-flow";
import { record } from "./record";
import { createShipmentParams, getShipmentNoParams, lgsErrorText, parseShipmentNos, parseStatusPush, parseStoreReturn, printLabelParams, statusEffect, storeMapParams } from "./logistics-core";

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
  try { const plain = decryptHex(enc); record("logistics", "storeMap(return)", {}, plain); return parseStoreReturn(plain); } catch { return null; }
}

/** POST one logistics API call from the server. Returns the decrypted reply, or the error in words. */
async function call(api: string, params: Record<string, string | number>): Promise<{ data: Record<string, unknown> } | { error: string }> {
  const res = await fetch(lgsUrl(api), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000), body: new URLSearchParams(envelope(params)) });
  const j = (await res.json()) as { Status?: string; Message?: string; EncryptData?: string; HashData?: string };
  let data: Record<string, unknown> = {};
  if (j.EncryptData) {
    if (j.HashData && !hashOk(j.EncryptData, j.HashData)) return { error: "NewebPay's reply failed the hash check" };
    const plain = decryptHex(j.EncryptData);
    try { data = JSON.parse(plain); } catch { data = Object.fromEntries(new URLSearchParams(plain)); }
  }
  record("logistics", api, params, { Status: j.Status, Message: j.Message, data });
  if (j.Status !== "SUCCESS") return { error: lgsErrorText(String(j.Status ?? "unknown"), j.Message) };
  return { data };
}

const fail = async (id: number, error: string) => { await db.update(order).set({ logisticsError: error.slice(0, 300) }).where(eq(order.id, id)).catch(() => {}); return { error }; };
const notifyUrl = () => `${process.env.BETTER_AUTH_URL}/api/newebpay/logistics`;

/** Create the NewebPay shipment for a paid store-pickup order. Idempotent, never throws: a failure is saved for the admin. */
export async function createShipment(orderId: number): Promise<{ ok: true } | { error: string }> {
  if (!logisticsOn()) return { error: "Logistics is not set up" };
  try {
    const [o] = await db.select().from(order).where(eq(order.id, orderId));
    if (!o) return { error: "Order not found" };
    if (o.shipping !== "cvs_711") return { error: "Only store pickup orders have a shipment" };
    if (o.logisticsStatus) return { ok: true };
    if (!o.paidAt || o.status === "cancelled" || o.status === "pending_payment") return { error: "The order is not paid" };
    if (!o.storeId) return fail(o.id, "No pickup store on this order");
    const r = await call("createShipment", createShipmentParams({ number: o.number, total: o.total, name: o.recipientName, phone: o.recipientPhone, email: o.email, storeId: o.storeId, notifyUrl: notifyUrl(), itemDesc: `9Lab order ${o.number}`, ...cfg(), timeStamp: Math.floor(Date.now() / 1000) }));
    if ("error" in r) return fail(o.id, r.error);
    await db.update(order).set({ logisticsStatus: "Shipment created", logisticsError: null }).where(eq(order.id, o.id));
    return { ok: true };
  } catch (e) { return fail(orderId, e instanceof Error ? e.message : "NewebPay request failed"); }
}

type Label = { action: string; fields: Record<string, string>; printed: number; skipped: { number: string; error: string }[] };

/**
 * For the Print label buttons: make sure each order has its shipment and shipping number, then return ONE signed form the browser
 * posts to NewebPay for all of them (at most 18). An order that fails (e.g. 1114 prepaid balance empty) is skipped and reported;
 * the rest still print.
 */
export async function prepareLabels(orderIds: number[]): Promise<Label | { error: string }> {
  if (!logisticsOn()) return { error: "Logistics is not set up" };
  try {
    const rows = await db.select().from(order).where(inArray(order.id, orderIds));
    const byId = new Map(rows.map((r) => [r.id, r])); const ordered = orderIds.flatMap((id) => (byId.get(id) ? [byId.get(id)!] : []));
    const skipped: Label["skipped"] = []; const ready: string[] = []; const need: typeof ordered = [];
    for (const o of ordered) {
      const made = await createShipment(o.id);
      if ("error" in made) { skipped.push({ number: o.number, error: made.error }); continue; }
      if (o.logisticsNo) ready.push(o.number); else need.push(o);
    }
    for (let i = 0; i < need.length; i += 10) { // getShipmentNo takes at most 10 numbers
      const chunk = need.slice(i, i + 10);
      const r = await call("getShipmentNo", getShipmentNoParams(chunk.map((o) => o.number), Math.floor(Date.now() / 1000)));
      for (const o of chunk) {
        const got = "error" in r ? r : parseShipmentNos(r.data).get(o.number) ?? { error: lgsErrorText("1115") };
        if ("error" in got) { await fail(o.id, got.error); skipped.push({ number: o.number, error: got.error }); continue; }
        await db.update(order).set({ logisticsNo: got.lgsNo, logisticsPrintNo: got.printNo || null, logisticsError: null }).where(eq(order.id, o.id));
        ready.push(o.number);
      }
    }
    const numbers = ordered.map((o) => o.number).filter((n) => ready.includes(n)); // keep the list order
    if (!numbers.length) return { error: skipped[0]?.error ?? "Nothing to print" };
    return { action: lgsUrl("printLabel"), fields: envelope(printLabelParams(numbers, cfg().lgsType, cfg().shipType, Math.floor(Date.now() / 1000))), printed: numbers.length, skipped };
  } catch (e) { return { error: e instanceof Error ? e.message : "NewebPay request failed" }; }
}

/** One order (the order page's Print label button). */
export async function prepareLabel(orderId: number): Promise<{ action: string; fields: Record<string, string> } | { error: string }> {
  const r = await prepareLabels([orderId]);
  return "error" in r ? r : { action: r.action, fields: r.fields };
}

/** Paid orders whose shipment failed because the prepaid balance is empty (dashboard alert). */
export async function prepaidEmptyCount() {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(order).where(sql`${order.logisticsError} like '1114%' and ${order.logisticsStatus} is null and ${order.status} <> 'cancelled'`);
  return r.n;
}

/** Apply a status push from NewebPay: show the text, move the order forward (never back), flag problems. Returns false when the push is not genuine. */
export async function applyStatusPush(form: FormData): Promise<boolean> {
  const enc = String(form.get("EncryptData_") ?? form.get("EncryptData") ?? ""), hash = String(form.get("HashData_") ?? form.get("HashData") ?? "");
  const uid = String(form.get("UID_") ?? form.get("UID") ?? "");
  if (!enc || !hash || !hashOk(enc, hash) || (uid && uid !== process.env.NEWEBPAY_MERCHANT_ID)) return false;
  let push; try { const plain = decryptHex(enc); record("logistics", "statusPush", {}, plain); push = parseStatusPush(plain); } catch { return false; }
  if (!push) return false;
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(order).where(eq(order.number, push.number)).for("update");
    if (!o || o.shipping !== "cvs_711") return; // not ours: acknowledge anyway so NewebPay stops retrying
    if (push.at && o.logisticsEventAt && push.at < o.logisticsEventAt) return; // an older event arriving late
    const fx = statusEffect(push.retId);
    const to = fx.move && o.status !== "cancelled" && o.status !== "returned" && canMove(o.status, fx.move) ? fx.move : null;
    await tx.update(order).set({
      logisticsStatus: push.text || o.logisticsStatus, logisticsEventAt: push.at ?? o.logisticsEventAt,
      ...(push.lgsNo && !o.logisticsNo && { logisticsNo: push.lgsNo }),
      ...(to && { status: to }),
      ...(fx.problem ? { logisticsError: `Parcel problem: ${push.text || push.retId}` } : o.logisticsError?.startsWith("Parcel problem") ? { logisticsError: null } : {}),
    }).where(eq(order.id, o.id));
  });
  return true;
}

/** Orders whose parcel reported a problem (store closed, number expired, returned …) and are not finished yet (dashboard alert). */
export async function parcelProblemCount() {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(order).where(sql`${order.logisticsError} like 'Parcel problem%' and ${order.status} not in ('picked_up', 'returned', 'cancelled')`);
  return r.n;
}
