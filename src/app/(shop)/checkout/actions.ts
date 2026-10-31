"use server";
import { lineTotal, orderRows } from "@/lib/addon-core";
import { randomInt } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { cartItem, order, orderItem, user, userCoupon } from "@/db/schema";
import { priceLines } from "@/lib/cart-actions";
import { findUnused, giftInfo } from "@/lib/coupon-db";
import { evaluateCoupon, normalizeCode } from "@/lib/coupons";
import { logisticsOn } from "@/lib/logistics";
import { CVS_MAX, STORE_COOKIE, verifyStore } from "@/lib/logistics-core";
import { MPG_VERSION, mpgForm } from "@/lib/newebpay";
import { toTwMobile } from "@/lib/phone";
import { requireUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { nt, shippingFee } from "@/lib/shop";
import { addressLine, isDistrictOf, TW_CITIES } from "@/lib/tw";

const Contact = z.object({
  email: z.email().max(200),
  recipientName: z.string().trim().min(1).max(30),
  recipientPhone: z.string().transform((v, ctx) => toTwMobile(v) ?? (ctx.addIssue({ code: "custom", message: "phone" }), z.NEVER)),
  payment: z.enum(["CREDIT", "LINEPAY", "APPLEPAY", "VACC"]),
});
const Ship = z.discriminatedUnion("shipping", [
  z.object({ shipping: z.literal("cvs_711") }), // store is picked on NewebPay's page
  z.object({ shipping: z.literal("home"), city: z.enum(TW_CITIES), district: z.string().trim().min(1).max(50), street: z.string().trim().min(1).max(200) })
    .refine((v) => isDistrictOf(v.city, v.district)), // the district must belong to the city
]);
const Invoice = z.discriminatedUnion("invoiceType", [
  z.object({ invoiceType: z.literal("member") }),
  z.object({ invoiceType: z.literal("mobile_barcode"), invoiceValue: z.string().trim().toUpperCase().regex(/^\/[0-9A-Z.+-]{7}$/) }),
  z.object({ invoiceType: z.literal("tax_id"), invoiceValue: z.string().trim().regex(/^\d{8}$/), invoiceTitle: z.string().trim().min(1).max(60) }),
  z.object({ invoiceType: z.literal("donate"), invoiceValue: z.string().trim().regex(/^\d{3,7}$/) }),
]);

export type PlaceState = { error?: string; gateway?: string; fields?: Record<string, string> } | null;

const taipeiDate = (d: Date) => // "261030"
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "2-digit", month: "2-digit", day: "2-digit" }).format(d).replaceAll("-", "");

export async function placeOrder(_: PlaceState, form: FormData): Promise<PlaceState> {
  const me = await requireUser("/checkout");
  const raw = Object.fromEntries(form);
  const c = Contact.safeParse(raw), s = Ship.safeParse(raw), inv = Invoice.safeParse(raw);
  if (!c.success || !s.success || !inv.success) return { error: "Please check the highlighted fields" };
  if (form.get("terms") !== "on") return { error: "Please accept the terms" };

  // Prices and stock always from the DB, never from the browser
  const cart = await db.select({ variantId: cartItem.variantId, qty: cartItem.qty }).from(cartItem).where(eq(cartItem.userId, me.id));
  const lines = await priceLines(cart);
  if (!lines.length) return { error: "Your cart is empty" };
  const want = new Map(cart.map((x) => [x.variantId, x.qty]));
  if (lines.length !== cart.length || lines.some((l) => l.qty !== want.get(l.variantId))) { // priceLines drops/caps at stock
    // write the capped quantities back so the customer isn't stuck: next attempt goes through
    const keep = new Map(lines.filter((l) => l.qty > 0).map((l) => [l.variantId, l.qty]));
    await db.transaction(async (tx) => {
      for (const { variantId } of cart) {
        const where = and(eq(cartItem.userId, me.id), eq(cartItem.variantId, variantId));
        const qty = keep.get(variantId);
        await (qty ? tx.update(cartItem).set({ qty }).where(where) : tx.delete(cartItem).where(where));
      }
    });
    refresh(); // re-render the order summary with the new quantities
    return { error: "Some items sold out or changed. We've updated your cart — please check the total and try again." };
  }

  const subtotal = lines.reduce((t, l) => t + lineTotal(l), 0);
  const { rates } = await getSettings();
  let fee = shippingFee(s.data.shipping, subtotal, rates), discount = 0, gift: { variantId: number; label: string } | null = null;

  // Coupon: must be in this user's wallet and unused; the server decides the effect, not the browser.
  const code = normalizeCode(String(form.get("coupon") ?? ""));
  const owned = code ? await findUnused(me.id, code) : null;
  if (code) {
    if (!owned) return { error: "That coupon isn't available. Remove it and try again." };
    const g = await giftInfo(owned.coupon.giftVariantId);
    const r = evaluateCoupon(owned.coupon, { subtotal, shipping: s.data.shipping, giftInStock: g?.inStock, rates });
    if (!r.ok) return { error: r.error };
    ({ discount, shippingFee: fee } = r);
    if (r.giftVariantId) gift = { variantId: r.giftVariantId, label: g!.label };
  }
  const total = subtotal - discount + fee;
  if (total <= 0) return { error: "Order total must be above NT$0" };
  // The screen showed `expectedTotal`. If shipping prices or a coupon changed in the meantime, don't charge a different
  // amount behind the customer's back: show the new page and let them confirm.
  const expected = Number(form.get("expectedTotal"));
  if (Number.isInteger(expected) && expected !== total) {
    refresh();
    return { error: `Prices changed while you were checking out. The total is now ${nt(total)}. Please review and place the order again.` };
  }
  if (s.data.shipping === "cvs_711" && total > CVS_MAX) return { error: `Store pickup is limited to ${nt(CVS_MAX)} per order. Choose home delivery or split the order.` };
  // Store picker on: the store comes from the signed cookie set by /api/newebpay/store, never from the form.
  // No fresh pick? The member's saved default store (from the database) stands in.
  const store = s.data.shipping === "cvs_711" && logisticsOn()
    ? verifyStore((await cookies()).get(STORE_COOKIE)?.value, process.env.BETTER_AUTH_SECRET!) ?? (me.defaultStoreId && me.defaultStoreName ? { id: me.defaultStoreId, name: me.defaultStoreName, addr: me.defaultStoreAddr ?? "", tel: "" } : null)
    : null;
  if (s.data.shipping === "cvs_711" && logisticsOn() && !store) return { error: "Please choose your pickup store first." };
  const number = `9L${taipeiDate(new Date())}${randomInt(10000, 100000)}`; // unique index rejects the rare clash

  try { await db.transaction(async (tx) => {
    const [o] = await tx.insert(order).values({
      number, userId: me.id, phone: me.phoneNumber!, email: c.data.email,
      shipping: s.data.shipping, recipientName: c.data.recipientName, recipientPhone: c.data.recipientPhone,
      address: s.data.shipping === "home" ? addressLine(s.data.city, s.data.district, s.data.street) : store?.addr ?? null,
      storeId: store?.id ?? null, storeName: store?.name ?? null,
      subtotal, shippingFee: fee, discount, couponCode: owned?.coupon.code ?? null, total, paymentMethod: c.data.payment,
      invoiceType: inv.data.invoiceType,
      invoiceValue: "invoiceValue" in inv.data ? inv.data.invoiceValue : null,
      invoiceTitle: "invoiceTitle" in inv.data ? inv.data.invoiceTitle : null,
    }).returning({ id: order.id });
    await tx.insert(orderItem).values([
      ...lines.flatMap((l) => orderRows(l).map((r) => ({ orderId: o.id, variantId: l.variantId, name: `${l.productName} · ${l.variantName}${r.deal ? " (add-on deal)" : ""}`, price: r.price, qty: r.qty }))),
      ...(gift ? [{ orderId: o.id, variantId: gift.variantId, name: `${gift.label} (free gift)`, price: 0, qty: 1 }] : []),
    ]);
    if (owned) {
      // Reserve, not consume: usedAt is set when the payment is confirmed (markPaid), so abandoned checkouts don't burn coupons.
      const held = await tx.update(userCoupon).set({ orderId: o.id })
        .where(and(eq(userCoupon.userId, me.id), eq(userCoupon.couponId, owned.coupon.id), isNull(userCoupon.usedAt))).returning({ id: userCoupon.couponId });
      if (!held.length) throw new Error("coupon taken"); // used by a payment that landed meanwhile → whole order rolls back
    }
    await tx.update(user).set({
      newsOptIn: form.get("newsOptIn") === "on" || me.newsOptIn,
      termsAcceptedAt: me.termsAcceptedAt ?? new Date(),
      contactEmail: me.contactEmail ?? c.data.email,
      ...(store && !me.defaultStoreId && { defaultStoreId: store.id, defaultStoreName: store.name, defaultStoreAddr: store.addr }), // first pickup store becomes the default
    }).where(eq(user.id, me.id));
  }); } catch (e) {
    if (e instanceof Error && e.message === "coupon taken") return { error: "That coupon was just used. Remove it and try again." };
    throw e;
  }

  if (store) (await cookies()).delete(STORE_COOKIE);
  const base = process.env.BETTER_AUTH_URL;
  const tomorrow = new Date(Date.now() + 86_400_000);
  return {
    gateway: process.env.NEWEBPAY_GATEWAY!,
    fields: mpgForm({
      MerchantID: process.env.NEWEBPAY_MERCHANT_ID!, RespondType: "JSON", TimeStamp: Math.floor(Date.now() / 1000), Version: MPG_VERSION,
      MerchantOrderNo: number, Amt: total, ItemDesc: `9Lab order ${number}`, Email: c.data.email,
      NotifyURL: `${base}/api/newebpay/notify`, ReturnURL: `${base}/api/newebpay/return`, ClientBackURL: `${base}/checkout`,
      [c.data.payment]: 1, // only the chosen method, so NewebPay's page opens straight on it
      ...(c.data.payment === "VACC" && { ExpireDate: `20${taipeiDate(tomorrow)}` }), // ATM: pay within ~24h
      // 7-ELEVEN pickup, prepaid (取貨不付款, orders ≤ NT$20,000). LgsType unset = B2C 大宗寄倉 if enabled in the
      // back office, else C2C 店到店 (C2C also offers FamilyMart / Hi-Life / OK). ponytail: pin once 9Lab picks one.
      ...(s.data.shipping === "cvs_711" && !logisticsOn() && { CVSCOM: 1 }), // store picker on: the store is already chosen
    }),
  };
}
