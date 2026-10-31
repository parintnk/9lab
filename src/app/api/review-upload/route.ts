import { currentUserId } from "@/lib/session";
import { hasAnyPurchase } from "@/lib/review-db";
import { saveImage } from "@/lib/upload-image";

// POST multipart { file } → { url }. Signed-in customers who have bought something (keeps strangers from filling the disk).
export async function POST(req: Request) {
  const uid = await currentUserId();
  if (!uid) return Response.json({ error: "Sign in required" }, { status: 401 });
  if (!(await hasAnyPurchase(uid))) return Response.json({ error: "Only customers can add photos" }, { status: 403 });
  return saveImage(req);
}
