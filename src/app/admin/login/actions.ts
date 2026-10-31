"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminLogin } from "@/lib/admin-auth";

export type LoginState = { error?: string; email?: string } | null;

export async function loginAction(_: LoginState, form: FormData): Promise<LoginState> {
  const p = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Enter your email and password" };
  const error = await adminLogin(p.data.email, p.data.password);
  if (error) return { error, email: p.data.email }; // React clears the form after an action; hand the email back
  redirect("/admin");
}
