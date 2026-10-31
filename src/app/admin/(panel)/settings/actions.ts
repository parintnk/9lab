"use server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-auth";
import { saveSetting as save } from "@/lib/settings-db";
import { NOTICE_MAX, ratesProblem } from "@/lib/settings-core";

type Res = { ok: true } | { error: string };

export async function saveShippingAction(input: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.object({ cvs_711: z.number(), home: z.number(), freeMin: z.number() }).safeParse(input);
  if (!p.success) return { error: "Fill in all three amounts" };
  const bad = ratesProblem(p.data); // whole numbers within bounds
  if (bad) return { error: bad };
  await save("shipping", p.data);
  return { ok: true };
}

export async function saveNoticeAction(text: unknown): Promise<Res> {
  await requireAdmin();
  const p = z.string().trim().min(1, "The notice can't be empty").max(NOTICE_MAX).safeParse(text);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Invalid notice" };
  await save("purchase_notice", p.data);
  return { ok: true };
}
