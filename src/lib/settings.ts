import { cache } from "react";
import { db } from "@/db";
import { setting } from "@/db/schema";
import { parseSettings, type Settings } from "./settings-core";

/** Current store settings (defaults for anything not set yet). Read once per request. */
export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.select().from(setting);
  return parseSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});
