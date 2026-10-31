import { randomUUID } from "node:crypto";

// Admin image uploads: stored on disk (a Docker volume in prod), always re-encoded to webp.
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_WIDTH = 1600;
export const uploadDir = () => process.env.UPLOAD_DIR || "./uploads";

/** What kind of image the bytes really are (by magic number, never by file name or MIME type). */
export function sniffImage(b: Uint8Array): "jpeg" | "png" | "webp" | null {
  const at = (i: number, ...xs: number[]) => xs.every((x, k) => b[i + k] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return "jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "webp"; // RIFF....WEBP
  return null; // svg / gif / php / html … all refused
}

export const newUploadName = () => `${randomUUID()}.webp`;
export { isUploadName } from "./upload-name.ts";
