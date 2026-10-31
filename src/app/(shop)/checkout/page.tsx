import { getT } from "@/i18n/server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { db } from "@/db";
import { cartItem } from "@/db/schema";
import { priceLines } from "@/lib/cart-actions";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/session";
import { liveLegal } from "@/lib/content";
import { CheckoutForm } from "./checkout-form";

// WF 1.6 + 1.9 on one page. 1.8 (login check) = requireUser: signing in by SMS *is* the
// "auto-create a member from the guest's mobile" step, so there is no separate guest checkout.
export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const t = await getT();
  const me = await requireUser("/checkout");
  const { failed } = await searchParams;
  const cart = await db.select({ variantId: cartItem.variantId, qty: cartItem.qty }).from(cartItem).where(eq(cartItem.userId, me.id));
  const lines = await priceLines(cart);
  const { rates, purchaseNotice } = await getSettings(); // read fresh here, not from the layout (it can be minutes old)
  if (!lines.length) redirect("/cart");

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-6">
      <h1 className="text-center text-[15px] font-semibold tracking-[.16em] uppercase">{t("Checkout")}</h1>
      {typeof failed === "string" && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{t("Payment failed: {reason}. Your cart is kept — try again.", { reason: failed })}</p>
      )}
      <CheckoutForm
        lines={lines} rates={rates} notice={purchaseNotice} legal={await liveLegal()}
        me={{
          email: me.contactEmail ?? "",
          name: [me.lastName, me.firstName].filter(Boolean).join(" "),
          phone: (me.phoneNumber && parsePhoneNumberFromString(me.phoneNumber)?.formatNational()) ?? "",
          city: me.city ?? "", district: me.district ?? "", street: me.street ?? "",
          newsOptIn: !!me.newsOptIn, termsAccepted: !!me.termsAcceptedAt,
        }}
      />
    </main>
  );
}
