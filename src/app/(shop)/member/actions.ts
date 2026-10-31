"use server";
import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { user } from "@/db/schema";
import { requireUser } from "@/lib/session";
import { isDistrictOf, TW_CITIES } from "@/lib/tw";

const opt = (s: z.ZodString) => s.optional().transform((v) => v || null);

const Profile = z.object({
  lastName: z.string().trim().min(1).max(50),
  firstName: z.string().trim().min(1).max(50),
  contactEmail: z.email().max(200),
  birthday: z.union([z.literal(""), z.iso.date().refine((d) => d <= new Date().toISOString().slice(0, 10))]).optional()
    .transform((v) => v || null),
  gender: z.enum(["female", "male", "none"]).optional().nullable(),
  city: z.union([z.literal(""), z.enum(TW_CITIES)]).optional().transform((v) => v || null),
  district: opt(z.string().trim().max(50)),
  street: opt(z.string().trim().max(200)),
  newsOptIn: z.literal("on").optional(),
});

export type SaveState = { ok?: boolean; error?: string } | null;

export async function saveProfile(_: SaveState, form: FormData): Promise<SaveState> {
  const me = await requireUser("/member");
  const p = Profile.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Please check the highlighted fields" };
  if (form.get("terms") !== "on") return { error: "Please accept the terms" };
  const { newsOptIn, ...rest } = p.data;
  const fields = { ...rest, district: rest.city && rest.district && isDistrictOf(rest.city, rest.district) ? rest.district : null }; // free text from before the dropdown is dropped

  await db.update(user).set({
    ...fields,
    name: `${fields.lastName} ${fields.firstName}`,
    newsOptIn: !!newsOptIn,
    termsAcceptedAt: me.termsAcceptedAt ?? new Date(), // keep the first acceptance date
  }).where(eq(user.id, me.id));
  refresh();
  return { ok: true };
}
