import { readFile } from "node:fs/promises";
import path from "node:path";
import { isUploadName, uploadDir } from "@/lib/uploads";

// Public. Only names we generated (uuid.webp) are read, so a path can't climb out of the folder.
export async function GET(_req: Request, ctx: RouteContext<"/uploads/[name]">) {
  const { name } = await ctx.params;
  if (!isUploadName(name)) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(path.join(uploadDir(), name));
    return new Response(new Uint8Array(body), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return new Response("Not found", { status: 404 });
    throw e;
  }
}
