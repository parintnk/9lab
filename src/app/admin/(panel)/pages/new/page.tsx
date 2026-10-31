import { requireAdmin } from "@/lib/admin-auth";
import { PageForm } from "../page-form";

export default async function NewPage() {
  await requireAdmin();
  return <PageForm initial={{ slug: "", title: "", body: "", active: false }} />;
}
