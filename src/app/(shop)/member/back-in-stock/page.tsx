import { getT } from "@/i18n/server";
import Link from "next/link";
import { inArray } from "drizzle-orm";
import { product } from "@/db/schema";
import { productCards } from "@/lib/catalog";
import { alertedProductIds } from "@/lib/stock-alert";
import { requireUser } from "@/lib/session";
import { ProductCard } from "../../product-card";

// WF 3.4 · Back in stock: the products you pressed Notify me on. "Back!" once something is available again.
// ponytail: no SMS / LINE message yet (no sender); this tab is the notification.
export default async function BackInStockPage() {
  const t = await getT();
  const me = await requireUser("/member/back-in-stock");
  const ids = await alertedProductIds(me.id);
  const cards = ids.length ? await productCards(inArray(product.id, ids)) : [];
  const sorted = [...cards].sort((a, b) => Number(a.soldOut) - Number(b.soldOut)); // restocked first

  if (!sorted.length) return (
    <div className="mt-10 text-center">
      <p className="text-neutral-500">{t("Nothing here yet. Press “Notify me” on a sold-out product.")}</p>
      <Link href="/products" className="mt-4 inline-block rounded-full bg-neutral-900 px-6 py-3 font-medium text-white">{t("Shop now")}</Link>
    </div>
  );
  return (
    <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6">
      {sorted.map((p) => (
        <ProductCard key={p.id} p={p} badge={p.soldOut ? undefined : t("BACK!")} />
      ))}
    </ul>
  );
}
