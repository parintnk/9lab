import { requireAdmin } from "@/lib/admin-auth";
import { PasswordForm } from "./password-form";

export default async function AccountPage() {
  const admin = await requireAdmin();
  return <PasswordForm email={admin.email} />;
}
