// How a product section is drawn on the desktop product page. Mobile always shows every section as an expandable row.
export const SECTION_KINDS = ["text", "benefits", "steps", "tags"] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];
export const SECTION_KIND_LABEL: Record<SectionKind, string> = { text: "Expandable text", benefits: "Key benefits (ticks)", steps: "Steps (1-2-3)", tags: "Tags (pills)" };
export const SECTION_KIND_HINT: Record<SectionKind, string> = {
  text: "A row you expand, on every screen.",
  benefits: "Desktop: a band with one tick per line.",
  steps: "Desktop: numbered steps, one per line.",
  tags: "Desktop: rounded pills, one per line.",
};
