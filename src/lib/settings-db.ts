import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { setting } from "@/db/schema";

/** Write one settings row, then make the storefront and admin pick it up. Call only after requireAdmin(). */
export async function saveSetting(key: string, value: unknown) {
  await db.insert(setting).values({ key, value }).onConflictDoUpdate({ target: setting.key, set: { value, updatedAt: new Date() } });
  revalidatePath("/", "layout");
}
