import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { product, variant } from "@/db/schema";
import type { GiftOption } from "./coupon-form";

/** Product options a coupon can give away: active options of active products. `keep` adds the one already chosen even if it was hidden since. */
export async function giftOptions(keep?: number | null): Promise<GiftOption[]> {
  const rows = await db.select({ id: variant.id, product: product.name, name: variant.name, stock: variant.stock, active: variant.active, live: product.active })
    .from(variant).innerJoin(product, eq(product.id, variant.productId))
    .where(and(eq(variant.active, true), eq(product.active, true))).orderBy(asc(product.name), asc(variant.id));
  const out: GiftOption[] = rows.map((r) => ({ id: r.id, label: `${r.product} · ${r.name}`, note: r.stock === 0 ? "sold out" : `${r.stock} left` }));
  if (keep && !out.some((g) => g.id === keep)) {
    const [r] = await db.select({ product: product.name, name: variant.name }).from(variant).innerJoin(product, eq(product.id, variant.productId)).where(eq(variant.id, keep));
    if (r) out.unshift({ id: keep, label: `${r.product} · ${r.name}`, note: "hidden, so the coupon is not working" });
  }
  return out;
}
