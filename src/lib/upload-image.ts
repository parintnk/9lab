import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { MAX_UPLOAD_BYTES, MAX_WIDTH, newUploadName, sniffImage, uploadDir } from "./uploads";

/**
 * Shared by the admin upload and the review upload: a multipart request → `/uploads/<uuid>.webp`.
 * Whatever comes in is decoded and re-encoded as webp (strips metadata and anything smuggled inside the file),
 * so we never serve the uploader's bytes. Callers check who is allowed to upload first.
 */
export async function saveImage(req: Request): Promise<Response> {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) return Response.json({ error: "Image is too large (max 8 MB)" }, { status: 413 });

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "No file" }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return Response.json({ error: "Image is too large (max 8 MB)" }, { status: 413 });

  const input = new Uint8Array(await file.arrayBuffer());
  if (!sniffImage(input)) return Response.json({ error: "Use a JPEG, PNG or WebP image" }, { status: 415 });

  let out: Buffer;
  try {
    out = await sharp(input, { limitInputPixels: 50_000_000 }).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  } catch {
    return Response.json({ error: "That image can't be read" }, { status: 422 });
  }

  const name = newUploadName();
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(path.join(uploadDir(), name), out);
  return Response.json({ url: `/uploads/${name}` });
}
