import { desc, eq, sql, sum } from "drizzle-orm";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/db";
import { product, stockAlert, variant } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";

// "Notify me" requests: how many members are waiting per product. Counts only (no names) until there is a message sender.
export default async function NotifyPage() {
  await requireAdmin();
  const rows = await db.select({
    id: product.id, name: product.name, active: product.active,
    waiting: sql<number>`count(distinct ${stockAlert.userId})::int`,
    stock: sum(variant.stock).mapWith(Number),
  }).from(stockAlert).innerJoin(variant, eq(variant.id, stockAlert.variantId)).innerJoin(product, eq(product.id, variant.productId))
    .groupBy(product.id).orderBy(desc(sql`count(distinct ${stockAlert.userId})`), product.name);
  const total = rows.reduce((t, r) => t + r.waiting, 0);
  const back = rows.filter((r) => r.stock > 0);

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Notify me</h1>
        <p className="text-sm text-muted-foreground">Members who pressed “Notify me” on a sold-out product. They see it marked “Back!” in their Back in stock tab once it has stock again.</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card><CardHeader><CardDescription>People waiting</CardDescription><CardTitle className="text-3xl">{total}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Products with requests</CardDescription><CardTitle className="text-3xl">{rows.length}</CardTitle></CardHeader></Card>
        <Card><CardHeader><CardDescription>Back in stock, still listed</CardDescription><CardTitle className="text-3xl">{back.length}</CardTitle></CardHeader></Card>
      </div>
      {rows.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>No requests</EmptyTitle><EmptyDescription>When a product sells out, shoppers can ask to be told when it&apos;s back.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Product</TableHead><TableHead className="text-right">People waiting</TableHead><TableHead className="text-right">Stock now</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell><Link href={`/admin/products/${r.id}`} className="font-medium hover:underline">{r.name}</Link>{!r.active && <Badge variant="outline" className="ml-2">Hidden</Badge>}</TableCell>
                  <TableCell className="text-right font-medium">{r.waiting}</TableCell>
                  <TableCell className="text-right">{r.stock}</TableCell>
                  <TableCell>{r.stock > 0 ? <Badge>Back in stock</Badge> : <Badge variant="secondary">Sold out</Badge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
