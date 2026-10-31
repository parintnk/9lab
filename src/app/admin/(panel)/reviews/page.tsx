import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { db } from "@/db";
import { product, review, user } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { taipeiDateTime } from "@/lib/format";
import { reviewerName, stars } from "@/lib/review-core";
import { ReviewActions } from "./review-actions";

const LIMIT = 200; // ponytail: no pagination; add it when there are hundreds of reviews
const TABS = [["all", "All"], ["visible", "Visible"], ["hidden", "Hidden"]] as const;

export default async function ReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  await requireAdmin();
  const raw = (await searchParams).status;
  const tab = TABS.find(([t]) => t === raw)?.[0] ?? "all";
  const rows = await db.select({
    id: review.id, rating: review.rating, body: review.body, photos: review.photos, hidden: review.hidden, createdAt: review.createdAt,
    product: product.name, slug: product.slug, first: user.firstName, last: user.lastName,
  }).from(review).innerJoin(product, eq(product.id, review.productId)).innerJoin(user, eq(user.id, review.userId))
    .where(tab === "all" ? undefined : eq(review.hidden, tab === "hidden")).orderBy(desc(review.id)).limit(LIMIT);

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Reviews</h1>
        <p className="text-sm text-muted-foreground">New reviews go live straight away. Hide one to take it off the shop (and out of the average) without losing it.</p>
      </div>
      <Tabs value={tab}>
        <TabsList>{TABS.map(([t, label]) => <TabsTrigger key={t} value={t} nativeButton={false} render={<Link href={t === "all" ? "/admin/reviews" : `/admin/reviews?status=${t}`} />}>{label}</TabsTrigger>)}</TabsList>
      </Tabs>
      {rows.length === 0 ? (
        <Empty><EmptyHeader><EmptyTitle>No reviews</EmptyTitle><EmptyDescription>Customers who bought a product can review it on its page.</EmptyDescription></EmptyHeader></Empty>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Product</TableHead><TableHead>Rating</TableHead><TableHead>Review</TableHead><TableHead>By</TableHead><TableHead>Date</TableHead><TableHead className="text-right">Actions</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell><Link href={`/products/${r.slug}#reviews`} target="_blank" className="font-medium hover:underline">{r.product}</Link></TableCell>
                  <TableCell><span aria-label={`${r.rating} stars`}>{stars(r.rating)}</span></TableCell>
                  <TableCell className="max-w-sm whitespace-normal">
                    <p className="line-clamp-3">{r.body}</p>
                    {r.photos.length > 0 && <div className="mt-1 flex gap-1">{r.photos.map((u) => <a key={u} href={u} target="_blank" rel="noopener">
{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={u} alt="Review photo" className="size-10 rounded object-cover" /></a>)}</div>}
                  </TableCell>
                  <TableCell>{reviewerName(r.first, r.last)}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{taipeiDateTime(r.createdAt)} {r.hidden && <Badge variant="outline">Hidden</Badge>}</TableCell>
                  <TableCell><ReviewActions id={r.id} hidden={r.hidden} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
