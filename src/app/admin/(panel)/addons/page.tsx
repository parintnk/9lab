import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { addonDeal, product, variant } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { AddonsManager } from "./addons-manager";

export default async function AddonsPage() {
  await requireAdmin();
  const all = await db.select({ id: variant.id, product: product.name, variant: variant.name, price: variant.price, stock: variant.stock })
    .from(variant).innerJoin(product, eq(product.id, variant.productId)).where(eq(variant.active, true)).orderBy(asc(product.name), asc(variant.price));
  const deals = await db.select().from(addonDeal).orderBy(asc(addonDeal.sort), asc(addonDeal.variantId));
  const by = new Map(all.map((v) => [v.id, v]));
  const rows = deals.flatMap((d) => { const v = by.get(d.variantId); return v ? [{ variantId: d.variantId, name: `${v.product} · ${v.variant}`, price: v.price, dealPrice: d.price, active: d.active, stock: v.stock }] : []; });
  const options = all.filter((v) => !deals.some((d) => d.variantId === v.id)).map((v) => ({ value: String(v.id), label: `${v.product} · ${v.variant} (NT$${v.price})` }));

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Add-on deals</h1>
        <p className="text-sm text-muted-foreground">Special prices shown in the cart. A deal gives its price to one unit, and only while the cart also holds something that isn&apos;t a deal.</p>
      </div>
      <AddonsManager rows={rows} options={options} />
    </>
  );
}
