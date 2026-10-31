"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { subscribe, unsubscribe } from "@/lib/stock-alert";
import { createReview, deleteOwnReview, updateReview } from "@/lib/review-db";
import { requireUser } from "@/lib/session";

export type ReviewState = { error?: string; ok?: boolean };

// requireUser, then Zod for the shape; createReview checks the purchase, the rules and the one-review limit.
const parse = (form: FormData) => z.object({ rating: z.coerce.number(), body: z.string(), photos: z.array(z.string()) })
  .safeParse({ rating: form.get("rating"), body: form.get("body"), photos: form.getAll("photo") });

export async function createReviewAction(_: ReviewState, form: FormData): Promise<ReviewState> {
  const productId = Number(form.get("productId"));
  const me = await requireUser("/products");
  const p = parse(form);
  if (!p.success || !Number.isInteger(productId)) return { error: "Invalid request" };
  const r = await createReview(me.id, productId, p.data);
  if ("error" in r) return r;
  revalidatePath("/products/[slug]", "page");
  return { ok: true };
}

// Edit / delete: always the signed-in user's own review (the lib functions match on user id + product).
export async function updateReviewAction(_: ReviewState, form: FormData): Promise<ReviewState> {
  const productId = Number(form.get("productId"));
  const me = await requireUser("/products");
  const p = parse(form);
  if (!p.success || !Number.isInteger(productId)) return { error: "Invalid request" };
  const r = await updateReview(me.id, productId, p.data);
  if ("error" in r) return r;
  revalidatePath("/products/[slug]", "page");
  return { ok: true };
}

export async function deleteReviewAction(productId: unknown): Promise<ReviewState> {
  const me = await requireUser("/products");
  const id = z.number().int().positive().safeParse(productId);
  if (!id.success) return { error: "Invalid request" };
  const r = await deleteOwnReview(me.id, id.data);
  if ("error" in r) return r;
  revalidatePath("/products/[slug]", "page");
  return { ok: true };
}

// Notify me: always the signed-in user's own request; subscribe() checks the product really is sold out.
export async function notifyAction(productId: unknown, on: unknown): Promise<ReviewState> {
  const me = await requireUser("/products");
  const p = z.object({ id: z.number().int().positive(), on: z.boolean() }).safeParse({ id: productId, on });
  if (!p.success) return { error: "Invalid request" };
  const r = p.data.on ? await subscribe(me.id, p.data.id) : await unsubscribe(me.id, p.data.id);
  if ("error" in r) return r;
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/member/back-in-stock");
  return { ok: true };
}
