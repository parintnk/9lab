// Skin types a product can be tagged with (prototype: hamburger "SKIN TYPE", Filter sheet). The admin ticks them per product.
export const SKIN_TYPES = ["dry", "oily", "combination", "sensitive", "acne-prone"] as const;
export type SkinType = (typeof SKIN_TYPES)[number];
export const SKIN_LABEL: Record<SkinType, string> = { dry: "Dry", oily: "Oily", combination: "Combination", sensitive: "Sensitive", "acne-prone": "Acne-prone" };
export const parseSkin = (v: unknown): SkinType | null => SKIN_TYPES.find((s) => s === (Array.isArray(v) ? v[0] : v)) ?? null;
