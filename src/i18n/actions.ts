"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { isLocale } from "./locales";

// The visitor's own choice, remembered for a year. Anything that isn't one of our languages is ignored.
export async function setLocaleAction(locale: unknown) {
  if (!isLocale(locale)) return;
  (await cookies()).set("lang", locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
}
