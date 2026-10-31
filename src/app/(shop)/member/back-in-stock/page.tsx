import { FavTabs } from "../tabs";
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
    <><FavTabs /><div className="flex flex-col items-center gap-3 px-6 py-[60px] text-center">
      <span className="text-[28px]">♡</span>
      <b className="text-[16px]">{t("Nothing here yet. Press “Notify me” on a sold-out product.")}</b>
      <Link href="/products" className="grid h-11 w-[180px] place-items-center rounded-full bg-neutral-900 text-[13px] text-white">{t("Shop now")}</Link>
    </div></>
  );
  return (
    <><FavTabs /><ul className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 pb-10">
      {sorted.map((p) => (
        <ProductCard key={p.id} p={p} badge={p.soldOut ? undefined : t("BACK!")} />
      ))}
    </ul></>
  );
}
