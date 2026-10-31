import { parsePhoneNumberFromString } from "libphonenumber-js";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/admin-auth";
import { taipeiDateTime } from "@/lib/format";
import { walletState } from "@/lib/member-admin";
import { givableCoupons, memberDetail } from "@/lib/member-admin-db";
import { nt } from "@/lib/shop";
import { StatusBadge } from "../../_components/status-badge";
import { GiveCouponCard } from "./give-coupon-card";
import { PointsCard } from "./points-card";

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[8rem_1fr] gap-2 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="min-w-0 break-words">{children || "—"}</dd></div>;
}
const SOURCE: Record<string, string> = { code: "Typed the code", claimed: "Claimed", birthday: "Birthday", line_friend: "LINE friend", admin: "Given by the team" };

// Read-only view of one member (we never edit a shopper's data for them) plus the two team actions: adjust points, give a coupon.
export default async function MemberPage({ params }: PageProps<"/admin/members/[id]">) {
  await requireAdmin();
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const d = await memberDetail(id);
  if (!d) notFound();
  const { u } = d;
  const options = await givableCoupons(id);
  const now = new Date();
  const name = [u.lastName, u.firstName].filter(Boolean).join(" ") || u.name;
  const phone = u.phoneNumber ? parsePhoneNumberFromString(u.phoneNumber)?.formatNational() ?? u.phoneNumber : null;
  const address = [u.city, u.district, u.street].filter(Boolean).join(" ");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{name}</h1>
        <Badge variant="outline" className="capitalize">{u.tier ?? "member"}</Badge>
        {u.createdVia === "guest" && <Badge variant="secondary">Guest</Badge>}
        <span className="text-sm text-muted-foreground">Joined {taipeiDateTime(u.createdAt)}</span>
        <Link href="/admin/members" className="ml-auto text-sm underline underline-offset-4">All members</Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle><CardDescription>As the member entered it. Read-only: they edit it themselves.</CardDescription></CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-2">
                <Row k="Mobile">{phone}</Row>
                <Row k="Email">{u.contactEmail}</Row>
                <Row k="Birthday">{u.birthday}</Row>
                <Row k="Gender">{u.gender}</Row>
                <Row k="Address">{address}</Row>
                <Row k="Pickup store">{u.defaultStoreName ? `${u.defaultStoreName} #${u.defaultStoreId}` : null}</Row>
                <Row k="Offers (LINE / email)">{u.newsOptIn ? "Yes" : "No"}</Row>
                <Row k="Terms accepted">{u.termsAcceptedAt ? taipeiDateTime(u.termsAcceptedAt) : null}</Row>
                <Row k="Signed up via">{u.createdVia}</Row>
                <Row k="Favorites · reviews">{d.favorites} · {d.reviews}</Row>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Orders</CardTitle><CardDescription>Latest 20.</CardDescription></CardHeader>
            <CardContent>
              {d.orders.length === 0 ? <p className="text-sm text-muted-foreground">No orders yet.</p> : (
                <Table>
                  <TableHeader><TableRow><TableHead>Order</TableHead><TableHead className="hidden sm:table-cell">Date</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
                  <TableBody>{d.orders.map((o) => (
                    <TableRow key={o.number}>
                      <TableCell className="font-medium"><Link href={`/admin/orders/${o.number}`} className="underline-offset-4 hover:underline">#{o.number}</Link></TableCell>
                      <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">{taipeiDateTime(o.createdAt)}</TableCell>
                      <TableCell><StatusBadge status={o.status} /></TableCell>
                      <TableCell className="text-right tabular-nums">{nt(o.total)}</TableCell>
                    </TableRow>
                  ))}</TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Points</CardTitle><CardDescription>Balance <b className="text-foreground tabular-nums">{d.balance.toLocaleString("en-US")}</b> · newest first, latest 100</CardDescription></CardHeader>
              <CardContent>
                {d.ledger.length === 0 ? <p className="text-sm text-muted-foreground">No points yet.</p> : (
                  <ul className="flex flex-col gap-2 text-sm">{d.ledger.map((l) => (
                    <li key={l.id} className="grid grid-cols-[3.5rem_1fr] gap-2">
                      <b className={`tabular-nums ${l.delta < 0 ? "text-destructive" : ""}`}>{l.delta > 0 ? "+" : ""}{l.delta}</b>
                      <span className="min-w-0 break-words">{l.reason}{l.orderNumber && <> · <Link href={`/admin/orders/${l.orderNumber}`} className="underline underline-offset-4">#{l.orderNumber}</Link></>}<span className="block text-xs text-muted-foreground">{taipeiDateTime(l.at)}</span></span>
                    </li>
                  ))}</ul>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Coupons</CardTitle><CardDescription>Their wallet.</CardDescription></CardHeader>
              <CardContent>
                {d.wallet.length === 0 ? <p className="text-sm text-muted-foreground">Nothing in the wallet.</p> : (
                  <ul className="flex flex-col gap-3 text-sm">{d.wallet.map((c) => {
                    const st = walletState(c, now);
                    return (
                      <li key={c.code} className="flex flex-col gap-0.5">
                        <span className="flex flex-wrap items-center gap-2"><b>{c.code}</b><Badge variant={st === "Claimed" ? "default" : "secondary"}>{st}</Badge></span>
                        <span className="text-muted-foreground">{c.title} · {SOURCE[c.source] ?? c.source} · {taipeiDateTime(c.claimedAt).slice(0, 10)}{c.orderNumber && <> · <Link href={`/admin/orders/${c.orderNumber}`} className="underline underline-offset-4">#{c.orderNumber}</Link></>}</span>
                      </li>
                    );
                  })}</ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <PointsCard userId={u.id} name={name} balance={d.balance} />
          <GiveCouponCard userId={u.id} options={options} />
        </div>
      </div>
    </div>
  );
}
