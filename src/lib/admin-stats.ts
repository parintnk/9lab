import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { COUNTED, TO_SHIP, splitPeriods, type Range } from "./admin-stats-core";

// Dashboard queries. DB timestamps are UTC wall-clock (`timestamp` without tz); days are Taipei days.
// COUNTED / TO_SHIP are constants, so inlining them as SQL literals is safe.
const lit = (xs: readonly string[]) => sql.raw(xs.map((s) => `'${s}'`).join(","));
const COUNTED_SQL = lit(COUNTED);
const TO_SHIP_SQL = lit(TO_SHIP);
const tpe = (col: string) => sql.raw(`((${col} at time zone 'UTC') at time zone 'Asia/Taipei')::date`);
const TODAY = sql.raw(`(now() at time zone 'Asia/Taipei')::date`);
const rows = async <T,>(q: SQL) => (await db.execute(q)) as unknown as T[];

type Day = { day: string; revenue: number; orders: number };

/** Numbers for the sidebar badge, cheap enough to run on every admin page. */
export async function sidebarCounts() {
  const [r] = await rows<{ toShip: number; refunds: number; returns: number }>(sql`
    select (count(*) filter (where status in (${TO_SHIP_SQL})))::int as "toShip", (count(*) filter (where refund_status = 'needed'))::int as refunds,
      (count(*) filter (where return_status = 'requested'))::int as returns from "order"`);
  return r;
}

export async function dashboardData(days: Range) {
  const paidDay = tpe("o.paid_at");
  const [daily, pipeline, top, pay, ship, members, [memberTotal], coupons, lowStock, recent, [toShip], [stale], [refunds]] = await Promise.all([
    rows<Day>(sql`
      with d as (select generate_series(${TODAY} - ${days * 2 - 1}::int, ${TODAY}, interval '1 day')::date as day)
      select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(o.total), 0)::int as revenue, count(o.id)::int as orders
      from d left join "order" o on ${paidDay} = d.day and o.status in (${COUNTED_SQL})
      group by d.day order by d.day`),
    rows<{ status: string; n: number }>(sql`
      select status, count(*)::int as n from "order" where ${tpe("created_at")} > ${TODAY} - ${days}::int group by status`),
    rows<{ name: string; units: number; revenue: number }>(sql`
      select oi.name, sum(oi.qty)::int as units, sum(oi.qty * oi.price)::int as revenue
      from order_item oi join "order" o on o.id = oi.order_id
      where o.status in (${COUNTED_SQL}) and oi.price > 0 and ${paidDay} > ${TODAY} - ${days}::int
      group by oi.name order by units desc, revenue desc limit 5`),
    rows<{ key: string; n: number }>(sql`
      select coalesce(o.payment_method, '?') as key, count(*)::int as n from "order" o
      where o.status in (${COUNTED_SQL}) and ${paidDay} > ${TODAY} - ${days}::int group by 1 order by n desc`),
    rows<{ key: string; n: number }>(sql`
      select o.shipping as key, count(*)::int as n from "order" o
      where o.status in (${COUNTED_SQL}) and ${paidDay} > ${TODAY} - ${days}::int group by 1 order by n desc`),
    rows<{ day: string; n: number }>(sql`
      with d as (select generate_series(${TODAY} - ${days - 1}::int, ${TODAY}, interval '1 day')::date as day)
      select to_char(d.day, 'YYYY-MM-DD') as day, count(u.id)::int as n
      from d left join "user" u on ${tpe("u.created_at")} = d.day group by d.day order by d.day`),
    rows<{ n: number }>(sql`select count(*)::int as n from "user"`),
    rows<{ code: string; claimed: number; used: number; discount: number }>(sql`
      select c.code, count(uc.user_id)::int as claimed, count(uc.used_at)::int as used,
        coalesce((select sum(o.discount) from "order" o where o.coupon_code = c.code and o.status in (${COUNTED_SQL})), 0)::int as discount
      from coupon c left join user_coupon uc on uc.coupon_id = c.id
      group by c.id order by claimed desc, c.code limit 6`),
    rows<{ variantId: number; productId: number; name: string; variant: string; stock: number }>(sql`
      select v.id as "variantId", p.id as "productId", p.name, v.name as variant, v.stock
      from variant v join product p on p.id = v.product_id where p.active and v.active and v.stock <= 5 order by v.stock, p.name limit 8`),
    rows<{ number: string; status: string; total: number; recipient: string; createdAt: Date }>(sql`
      select number, status, total, recipient_name as recipient, created_at as "createdAt" from "order" order by created_at desc, id desc limit 8`),
    rows<{ n: number; oldest: Date | null }>(sql`
      select count(*)::int as n, min(paid_at) as oldest from "order" where status in (${TO_SHIP_SQL})`),
    rows<{ n: number }>(sql`
      select count(*)::int as n from "order"
      where status = 'pending_payment' and created_at < now() - interval '24 hours' and created_at > now() - interval '30 days'`),
    rows<{ n: number }>(sql`select count(*)::int as n from "order" where refund_status = 'needed'`),
  ]);

  const { current, previous } = splitPeriods(daily, days);
  return {
    current, previous, pipeline, top, pay, ship, members, memberTotal: memberTotal.n, coupons, lowStock,
    recent: recent.map((r) => ({ ...r, createdAt: new Date(r.createdAt).toISOString() })),
    toShip: { n: toShip.n, oldest: toShip.oldest ? new Date(toShip.oldest) : null },
    stale: stale.n,
    refunds: refunds.n,
  };
}
