import { eq, sql } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/db";
import { coupon, userCoupon } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { COUNTED } from "@/lib/admin-stats-core";
import { dateToTaipeiInput } from "@/lib/coupon-admin";
import { nt } from "@/lib/shop";
import { CouponForm, type FormValues } from "../coupon-form";
import { giftOptions } from "../gift-options";

export default async function EditCouponPage({ params }: PageProps<"/admin/coupons/[id]">) {
  await requireAdmin();
  const { id: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const id = Number(raw);
  const [c] = await db.select().from(coupon).where(eq(coupon.id, id));
  if (!c) notFound();

  const [[stats], gifts] = await Promise.all([
    db.select({
      claimed: sql<number>`count(${userCoupon.userId})::int`,
      used: sql<number>`count(${userCoupon.usedAt})::int`,
    }).from(userCoupon).where(eq(userCoupon.couponId, id)),
    giftOptions(c.giftVariantId),
  ]);
  // discount handed out through paid orders (cancelled / unpaid ones don't count)
  const [{ given }] = await db.execute(sql`select coalesce(sum(discount), 0)::int as given from "order" where coupon_code = ${c.code} and status in (${sql.raw(COUNTED.map((s) => `'${s}'`).join(","))})`) as unknown as { given: number }[];

  const initial: FormValues = {
    code: c.code, title: c.title, kind: c.kind as FormValues["kind"], value: c.value ? String(c.value) : "", max: c.maxDiscount === null ? "" : String(c.maxDiscount),
    minSpend: String(c.minSpend), shippingOnly: (c.shippingOnly as FormValues["shippingOnly"] | null) ?? "any", gift: c.giftVariantId ? String(c.giftVariantId) : "",
    claimable: c.claimable, starts: dateToTaipeiInput(c.startsAt), ends: dateToTaipeiInput(c.endsAt), active: c.active,
  };

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
      <Card className="lg:col-start-3 lg:row-start-1">
        <CardHeader><CardTitle>{c.code}</CardTitle><CardDescription>How this coupon is doing</CardDescription></CardHeader>
        <CardContent>
          <dl className="grid grid-cols-3 gap-4 text-sm lg:grid-cols-1">
            <div><dt className="text-muted-foreground">Claimed</dt><dd className="text-2xl font-semibold tabular-nums">{stats.claimed}</dd></div>
            <div><dt className="text-muted-foreground">Used</dt><dd className="text-2xl font-semibold tabular-nums">{stats.used}</dd></div>
            <div><dt className="text-muted-foreground">Discount given</dt><dd className="text-2xl font-semibold tabular-nums">{nt(given)}</dd></div>
          </dl>
        </CardContent>
      </Card>
      <div className="lg:col-span-2 lg:col-start-1 lg:row-start-1"><CouponForm id={c.id} initial={initial} gifts={gifts} claimed={stats.claimed} /></div>
    </div>
  );
}
