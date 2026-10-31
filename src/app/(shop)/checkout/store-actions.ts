"use server";
import { randomBytes } from "node:crypto";
import { logisticsOn, storeMapForm } from "@/lib/logistics";
import { MEMBER_TOKEN } from "@/lib/logistics-core";
import { requireUser } from "@/lib/session";

/** The form the browser posts to NewebPay's 7-ELEVEN store map. NewebPay sends the shopper back to /api/newebpay/store. */
export async function startStoreMap(kind: "checkout" | "member" = "checkout") {
  await requireUser("/checkout");
  if (!logisticsOn()) throw new Error("Store picker is off");
  const token = `${kind === "member" ? MEMBER_TOKEN : "S"}${randomBytes(9).toString("hex")}`; // one-off 19 chars: the order does not exist yet
  return storeMapForm(token, `${process.env.BETTER_AUTH_URL}/api/newebpay/store`);
}
