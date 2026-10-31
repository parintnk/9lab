import { desc } from "drizzle-orm";
import { PlusIcon } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/db";
import { page } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { taipeiDateTime } from "@/lib/format";

export default async function PagesAdmin() {
  await requireAdmin();
  const rows = await db.select().from(page).orderBy(desc(page.active), page.title);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Pages</h1>
          <p className="text-sm text-muted-foreground">About us, FAQ, shipping &amp; returns, privacy… A page is only visible once you switch it on.</p>
        </div>
        <Button nativeButton={false} render={<Link href="/admin/pages/new" />}><PlusIcon data-icon="inline-start" />New page</Button>
      </div>
      {rows.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>No pages yet</EmptyTitle><EmptyDescription>Create one, then link to it from the footer.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader><TableRow><TableHead>Page</TableHead><TableHead className="hidden sm:table-cell">Address</TableHead><TableHead>Status</TableHead><TableHead className="hidden md:table-cell">Last edited</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((p) => (
                <TableRow key={p.id}>
                  <TableCell><Link href={`/admin/pages/${p.id}`} className="font-medium underline-offset-4 hover:underline">{p.title}</Link></TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">/pages/{p.slug}</TableCell>
                  <TableCell><Badge variant={p.active ? "default" : "outline"}>{p.active ? "Live" : "Draft"}</Badge></TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums md:table-cell">{taipeiDateTime(p.updatedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
