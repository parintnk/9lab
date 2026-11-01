import { cookies } from "next/headers";
import { getT } from "@/i18n/server";
import { logisticsOn } from "@/lib/logistics";
import { STORE_COOKIE, verifyStore } from "@/lib/logistics-core";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { db } from "@/db";
import { cartItem } from "@/db/schema";
import { priceLines } from "@/lib/cart-actions";
import { isDistrictOf } from "@/lib/tw";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/session";
import { liveLegal } from "@/lib/content";
import { CheckoutForm } from "./checkout-form";

// WF 1.6 + 1.9 on one page. 1.8 (login check) = requireUser: signing in by SMS *is* the
// "auto-create a member from the guest's mobile" step, so there is no separate guest checkout.
export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const t = await getT();
  const me = await requireUser("/checkout");
  const { failed, store: storeParam } = await searchParams;
  const cart = await db.select({ variantId: cartItem.variantId, qty: cartItem.qty }).from(cartItem).where(eq(cartItem.userId, me.id));
  const lines = await priceLines(cart);
  const { rates, purchaseNotice } = await getSettings(); // read fresh here, not from the layout (it can be minutes old)
  if (!lines.length) redirect("/cart");

  return (
    <main className="mx-auto w-full max-w-2xl lg:max-w-6xl">
      <h1 className="sr-only">{t("Checkout")}</h1>
      {typeof failed === "string" && (
        <p role="alert" className="mx-4 mt-4 bg-red-50 px-3 py-2.5 text-sm text-red-700">{t("Payment failed: {reason}. Your cart is kept — try again.", { reason: failed })}</p>
      )}
      <CheckoutForm
        pickup={logisticsOn()} store={verifyStore((await cookies()).get(STORE_COOKIE)?.value, process.env.BETTER_AUTH_SECRET!) ?? (me.defaultStoreId && me.defaultStoreName ? { id: me.defaultStoreId, name: me.defaultStoreName, addr: me.defaultStoreAddr ?? "", tel: "" } : null)} storeFailed={!!storeParam}
        lines={lines} rates={rates} notice={purchaseNotice} legal={await liveLegal()}
        me={{
          email: me.contactEmail ?? "",
          name: [me.lastName, me.firstName].filter(Boolean).join(" "),
          phone: (me.phoneNumber && parsePhoneNumberFromString(me.phoneNumber)?.formatNational()) ?? "",
          city: me.city ?? "", district: me.city && me.district && isDistrictOf(me.city, me.district) ? me.district : "", street: me.street ?? "",
          newsOptIn: !!me.newsOptIn, termsAccepted: !!me.termsAcceptedAt,
        }}
      />
    </main>
  );
}
