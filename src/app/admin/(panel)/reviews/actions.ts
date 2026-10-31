"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { deleteReview, setReviewHidden } from "@/lib/review-db";

// requireAdmin() first (actions can be called directly), then Zod, then the lib function.
const Id = z.number().int().positive();
const done = () => { revalidatePath("/products/[slug]", "page"); revalidatePath("/admin/reviews"); return { ok: true as const }; };

export async function hideReviewAction(id: unknown, hidden: unknown) {
  await requireAdmin();
  const p = z.object({ id: Id, hidden: z.boolean() }).safeParse({ id, hidden });
  if (!p.success) return { error: "Invalid request" };
  await setReviewHidden(p.data.id, p.data.hidden);
  return done();
}

export async function deleteReviewAction(id: unknown) {
  await requireAdmin();
  const p = Id.safeParse(id);
  if (!p.success) return { error: "Invalid request" };
  await deleteReview(p.data);
  return done();
}
