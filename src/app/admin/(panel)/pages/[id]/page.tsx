import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { page } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { PageForm } from "../page-form";

export default async function EditPage({ params }: PageProps<"/admin/pages/[id]">) {
  await requireAdmin();
  const { id: raw } = await params;
  if (!/^\d{1,9}$/.test(raw)) notFound();
  const [p] = await db.select().from(page).where(eq(page.id, Number(raw)));
  if (!p) notFound();
  return <PageForm id={p.id} initial={{ slug: p.slug, title: p.title, body: p.body, active: p.active }} />;
}
