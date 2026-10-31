import { currentAdmin } from "@/lib/admin-auth";
import { saveImage } from "@/lib/upload-image";

// POST multipart { file } → { url }. Admins only.
export async function POST(req: Request) {
  if (!(await currentAdmin())) return Response.json({ error: "Sign in required" }, { status: 401 });
  return saveImage(req);
}
