import { and, desc, eq, gt, gte, ilike, isNull, lt, lte, or, sql, type SQL } from "drizzle-orm";
import { PlusIcon, SearchIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/db";
import { coupon } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { COUPON_TAB_LABEL, COUPON_TABS, couponStatus, couponSummary, parseCouponQuery, type CouponTab } from "@/lib/coupon-admin";
import { taipeiDateTime } from "@/lib/format";
import { escapeLike } from "@/lib/order-flow";
import { nt, SHIPPING, type ShippingMethod } from "@/lib/shop";

const LIMIT = 200; // ponytail: no pagination; add it if the store ever has hundreds of coupon templates

const where = (tab: CouponTab, now: Date): SQL | undefined => {
  switch (tab) {
    case "active": return and(eq(coupon.active, true), or(isNull(coupon.startsAt), lte(coupon.startsAt, now)), or(isNull(coupon.endsAt), gte(coupon.endsAt, now)));
    case "scheduled": return and(eq(coupon.active, true), gt(coupon.startsAt, now));
    case "expired": return and(eq(coupon.active, true), lt(coupon.endsAt, now));
    case "inactive": return eq(coupon.active, false);
    default: return undefined;
  }
};

const STATUS_BADGE = { active: "default", scheduled: "secondary", expired: "outline", inactive: "outline" } as const;
const STATUS_LABEL = { active: "Active", scheduled: "Scheduled", expired: "Expired", inactive: "Inactive" } as const;
const day = (d: Date | null) => (d ? taipeiDateTime(d) : null);

export default async function CouponsPage({ searchParams }: PageProps<"/admin/coupons">) {
  await requireAdmin();
  const { tab, q } = parseCouponQuery(await searchParams);
  const now = new Date();
  const like = q ? `%${escapeLike(q)}%` : null;
  const filter = and(where(tab, now), like ? or(ilike(coupon.code, like), ilike(coupon.title, like)) : undefined);
  const href = (status: CouponTab) => {
    const p = new URLSearchParams();
    if (status !== "all") p.set("status", status);
    if (q) p.set("q", q);
    return `/admin/coupons${p.size ? `?${p}` : ""}`;
  };

  const counts = Object.fromEntries(await Promise.all(COUPON_TABS.map(async (t) => [t, await db.$count(coupon, where(t, now))]))) as Record<CouponTab, number>;
  // Subqueries name their tables in full ("coupon"."id"): a bare "id" could resolve to the wrong table inside them.
  const rows = await db.select({
    id: coupon.id, code: coupon.code, title: coupon.title, kind: coupon.kind, value: coupon.value, maxDiscount: coupon.maxDiscount, minSpend: coupon.minSpend,
    shippingOnly: coupon.shippingOnly, claimable: coupon.claimable, startsAt: coupon.startsAt, endsAt: coupon.endsAt, active: coupon.active,
    claimed: sql<number>`(select count(*) from "user_coupon" uc where uc."coupon_id" = "coupon"."id")::int`,
    used: sql<number>`(select count(*) from "user_coupon" uc where uc."coupon_id" = "coupon"."id" and uc."used_at" is not null)::int`,
    gift: sql<string | null>`(select p."name" || ' · ' || v."name" from "variant" v join "product" p on p."id" = v."product_id" where v."id" = "coupon"."gift_variant_id")`,
    giftOk: sql<boolean | null>`(select (v."active" and p."active" and v."stock" > 0) from "variant" v join "product" p on p."id" = v."product_id" where v."id" = "coupon"."gift_variant_id")`,
  }).from(coupon).where(filter).orderBy(desc(coupon.id)).limit(LIMIT);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Coupons</h1>
          <p className="text-sm text-muted-foreground">{rows.length} {rows.length === 1 ? "coupon" : "coupons"}{q ? ` matching “${q}”` : ""}. Times are Taipei time.</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <form method="get" action="/admin/coupons" className="flex flex-1 gap-2 sm:w-72">
            {tab !== "all" && <input type="hidden" name="status" value={tab} />}
            <Input name="q" defaultValue={q} placeholder="Search code or title" aria-label="Search coupons" maxLength={60} />
            <Button type="submit" variant="outline" size="icon" aria-label="Search"><SearchIcon /></Button>
          </form>
          <Button nativeButton={false} render={<Link href="/admin/coupons/new" />}><PlusIcon data-icon="inline-start" />New coupon</Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Tabs value={tab}>
          <TabsList variant="line">
            {COUPON_TABS.map((t) => (
              <TabsTrigger key={t} value={t} nativeButton={false} render={<Link href={href(t)} />}>
                {COUPON_TAB_LABEL[t]}<span className="text-xs text-muted-foreground tabular-nums">{counts[t]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {rows.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No coupons found</EmptyTitle>
            <EmptyDescription>{q || tab !== "all" ? "Try a different search or filter." : "Create a coupon to offer a discount, free shipping or a gift."}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Coupon</TableHead>
                <TableHead>Offer</TableHead>
                <TableHead className="hidden text-right lg:table-cell">Min. spend</TableHead>
                <TableHead className="hidden xl:table-cell">Valid</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Claimed / used</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => {
                const status = couponStatus(c, now);
                return (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link href={`/admin/coupons/${c.id}`} className="block">
                        <span className="block font-medium underline-offset-4 hover:underline">{c.code}</span>
                        <span className="block max-w-56 truncate text-xs text-muted-foreground">{c.title}</span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      {couponSummary(c)}
                      {c.shippingOnly && <span className="block text-xs text-muted-foreground">{SHIPPING[c.shippingOnly as ShippingMethod].label} only</span>}
                      {c.kind === "gift" && c.gift && <span className="block max-w-56 truncate text-xs text-muted-foreground">{c.gift}</span>}
                    </TableCell>
                    <TableCell className="hidden text-right tabular-nums lg:table-cell">{c.minSpend ? nt(c.minSpend) : "—"}</TableCell>
                    <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">{day(c.startsAt) ?? "Now"} → {day(c.endsAt) ?? "No end"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={STATUS_BADGE[status]}>{STATUS_LABEL[status]}</Badge>
                        <Badge variant="outline">{c.claimable ? "Listed" : "Code only"}</Badge>
                        {c.kind === "gift" && c.giftOk !== true && <Badge variant="destructive">Gift unavailable</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{c.claimed} / {c.used}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
