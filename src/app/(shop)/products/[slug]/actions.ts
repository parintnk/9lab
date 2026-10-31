"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createReview } from "@/lib/review-db";
import { requireUser } from "@/lib/session";

export type ReviewState = { error?: string; ok?: boolean };

// requireUser, then Zod for the shape; createReview checks the purchase, the rules and the one-review limit.
export async function createReviewAction(_: ReviewState, form: FormData): Promise<ReviewState> {
  const productId = Number(form.get("productId"));
  const me = await requireUser("/products");
  const p = z.object({ rating: z.coerce.number(), body: z.string(), photos: z.array(z.string()) })
    .safeParse({ rating: form.get("rating"), body: form.get("body"), photos: form.getAll("photo") });
  if (!p.success || !Number.isInteger(productId)) return { error: "Invalid request" };
  const r = await createReview(me.id, productId, p.data);
  if ("error" in r) return r;
  revalidatePath("/products/[slug]", "page");
  return { ok: true };
}
