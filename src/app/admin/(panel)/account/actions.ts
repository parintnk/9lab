"use server";
import { z } from "zod";
import { adminLogin, changeAdminPassword, requireAdmin } from "@/lib/admin-auth";
import { passwordProblem } from "@/lib/admin-crypto";

export type PasswordState = { ok?: boolean; error?: string } | null;

export async function changePasswordAction(_: PasswordState, form: FormData): Promise<PasswordState> {
  const admin = await requireAdmin();
  const p = z.object({ current: z.string().max(200), next: z.string().max(200), confirm: z.string().max(200) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Fill in all fields" };
  if (p.data.next !== p.data.confirm) return { error: "The new passwords don't match" };
  const weak = passwordProblem(p.data.next);
  if (weak) return { error: weak };
  const error = await changeAdminPassword(admin.id, p.data.current, p.data.next);
  if (error) return { error };
  return (await adminLogin(admin.email, p.data.next)) ? { error: "Password changed, please sign in again" } : { ok: true }; // old sessions were dropped
}
