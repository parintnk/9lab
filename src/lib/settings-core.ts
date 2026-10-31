import { parseAnnouncement, parsePopular, parsePopup, parseSocial, type AnnouncementItem, type Popup, type Social } from "./content-core.ts";
import { DEFAULT_RATES, type Rates } from "./shop.ts";

// Store settings: pure parts (shared by the admin form, server code and tests). Reading the table is in settings.ts.
export type Settings = { rates: Rates; purchaseNotice: string; announcement: AnnouncementItem[]; popup: Popup; social: Social; popular: string[] };

export const DEFAULT_NOTICE =
  "Please enter the recipient's real name — it must match the ID shown at pickup. Read the shopping guide and return policy before ordering.";

export const FEE_MAX = 10_000;
export const FREE_MIN_MAX = 1_000_000;
export const NOTICE_MAX = 2_000;

const whole = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

/** Error message for a proposed shipping setup, or null when it's fine. */
export function ratesProblem(r: { cvs_711: number; home: number; freeMin: number }): string | null {
  if (!whole(r.cvs_711, 0, FEE_MAX)) return `The 7-ELEVEN fee must be a whole number from 0 to ${FEE_MAX.toLocaleString("en-US")}`;
  if (!whole(r.home, 0, FEE_MAX)) return `The home delivery fee must be a whole number from 0 to ${FEE_MAX.toLocaleString("en-US")}`;
  if (!whole(r.freeMin, 1, FREE_MIN_MAX)) return `Free shipping must start at a whole number from 1 to ${FREE_MIN_MAX.toLocaleString("en-US")}`;
  return null;
}

/**
 * Rows of the `setting` table ({ key: json value }) → settings. Anything missing or malformed falls back to the
 * default for that field, so a bad row can never break checkout.
 */
export function parseSettings(input: Record<string, unknown>): Settings {
  const rows = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const sh = (rows.shipping && typeof rows.shipping === "object" ? rows.shipping : {}) as Record<string, unknown>;
  const pick = (v: unknown, min: number, max: number, fallback: number) => (whole(v, min, max) ? (v as number) : fallback);
  const notice = rows.purchase_notice;
  return {
    rates: {
      freeMin: pick(sh.freeMin, 1, FREE_MIN_MAX, DEFAULT_RATES.freeMin),
      fee: { cvs_711: pick(sh.cvs_711, 0, FEE_MAX, DEFAULT_RATES.fee.cvs_711), home: pick(sh.home, 0, FEE_MAX, DEFAULT_RATES.fee.home) },
    },
    purchaseNotice: typeof notice === "string" && notice.trim() ? notice.slice(0, NOTICE_MAX) : DEFAULT_NOTICE,
    announcement: parseAnnouncement(rows.announcement),
    popup: parsePopup(rows.popup),
    social: parseSocial(rows.social),
    popular: parsePopular(rows.popular),
  };
}
