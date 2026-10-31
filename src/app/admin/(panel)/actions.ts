"use server";
import { redirect } from "next/navigation";
import { adminLogout } from "@/lib/admin-auth";

export async function logoutAction() {
  await adminLogout();
  redirect("/admin/login");
}
