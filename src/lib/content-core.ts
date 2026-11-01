import { z } from "zod";
import { isUploadUrl } from "./catalog-admin.ts";

// Storefront content rules (pure: unit-tested, shared by the admin forms, server code and the storefront).

/**
 * Is this a link an admin may put on the storefront? An internal path ("/products") or an https:// URL.
 * Everything that can run code or leave through a side door is refused: javascript:, data:, http:, "//evil.com"
 * (protocol-relative), "/\evil.com" (browsers read the backslash as a slash), spaces and control characters.
 */
export function isSafeLink(s: unknown): s is string {
  if (typeof s !== "string" || s.length === 0 || s.length > 300) return false;
  if (/[\u0000- \u007f]/.test(s)) return false;
  if (s.startsWith("/")) return !s.startsWith("//") && !s.includes("\\");
  return /^https:\/\/[^/\\]+/.test(s);
}

/* ── announcement bar / welcome popup / social (stored in the `setting` table) ─────────────────── */
export type AnnouncementItem = { text: string; link: string | null };
export type Popup = { enabled: boolean; title: string; text: string; button: string; link: string };
export type Social = { instagram: string; line: string };

export const DEFAULT_POPUP: Popup = {
  enabled: false, title: "Join 9Lab Rewards", text: "Earn points on every order and get NT$100 off your first purchase.", button: "Join now", link: "/login",
};
export const LIMITS = { announcementItems: 10, announcementText: 120, popupTitle: 60, popupText: 300, popupButton: 30, label: 40, popularItems: 8, popularText: 30 } as const;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Stored announcement → clean list. Entries without text are dropped; an unsafe link is dropped (the text stays). */
export function parseAnnouncement(v: unknown): AnnouncementItem[] {
  const items = (v && typeof v === "object" ? (v as { items?: unknown }).items : null);
  if (!Array.isArray(items)) return [];
  return items.slice(0, LIMITS.announcementItems).flatMap((i) => {
    const text = str((i as { text?: unknown })?.text, LIMITS.announcementText);
    const link = (i as { link?: unknown })?.link;
    return text ? [{ text, link: isSafeLink(link) ? link : null }] : [];
  });
}

export function parsePopup(v: unknown): Popup {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const title = str(o.title, LIMITS.popupTitle), text = str(o.text, LIMITS.popupText), button = str(o.button, LIMITS.popupButton);
  return {
    enabled: o.enabled === true,
    title: title || DEFAULT_POPUP.title, text: text || DEFAULT_POPUP.text, button: button || DEFAULT_POPUP.button,
    link: isSafeLink(o.link) ? o.link : DEFAULT_POPUP.link,
  };
}

/** Popular searches: trimmed, de-duplicated, capped. */
export function parsePopular(v: unknown): string[] {
  const items = (v && typeof v === "object" ? (v as { items?: unknown }).items : null);
  if (!Array.isArray(items)) return [];
  return [...new Set(items.map((i) => str(i, LIMITS.popularText)).filter(Boolean))].slice(0, LIMITS.popularItems);
}

export function parseSocial(v: unknown): Social {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const url = (x: unknown) => (isSafeLink(x) && x.startsWith("https://") ? x : "");
  return { instagram: url(o.instagram), line: url(o.line) };
}

/** Changes whenever the popup wording changes, so a rewritten popup is shown again to people who closed the old one. */
export function popupVersion(p: Popup): string {
  let h = 5381;
  for (const ch of `${p.title}\n${p.text}\n${p.button}\n${p.link}`) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(36);
}
export const POPUP_QUIET_DAYS = 7;
/** `seen` = what the visitor's browser remembers about closing the popup. Shown again after 7 days or when the wording changed. */
export function shouldShowPopup(seen: { at: number; v: string } | null, now: number, version: string): boolean {
  if (!seen || typeof seen.at !== "number" || seen.v !== version) return true;
  return now - seen.at >= POPUP_QUIET_DAYS * 86_400_000;
}

/* ── footer / member menu links ─────────────────────────────────────────────────────────────────── */
const PAGE_LINK = /^\/pages\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;
/** A footer link to a content page that isn't published yet would 404, so it is left out until the page goes live. */
export function visibleLinks<T extends { href: string }>(links: readonly T[], activeSlugs: ReadonlySet<string>): T[] {
  return links.filter((l) => { const m = PAGE_LINK.exec(l.href); return !m || activeSlugs.has(m[1]); });
}

/* ── content pages: a small, safe text format ───────────────────────────────────────────────────── */
export type PageNode = { kind: "h2"; text: string } | { kind: "p"; text: string } | { kind: "ul"; items: string[] };

/**
 * Blank line = new paragraph · "## " = heading · "- " = bullet. Nothing is ever interpreted as HTML:
 * `<script>` is just text on the page.
 */
export function parsePageBody(body: string): PageNode[] {
  const out: PageNode[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: "p", text: para.join("\n") });
    if (list.length) out.push({ kind: "ul", items: list });
    para = []; list = [];
  };
  for (const raw of body.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    if (line.startsWith("## ")) { flush(); const t = line.slice(3).trim(); if (t) out.push({ kind: "h2", text: t }); continue; }
    if (line.startsWith("- ")) { if (para.length) flush(); const t = line.slice(2).trim(); if (t) list.push(t); continue; }
    if (list.length) flush();
    para.push(line);
  }
  flush();
  return out;
}

export const PAGE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const PAGE_LIMITS = { title: 80, body: 20_000 } as const;

/* ── home page blocks ───────────────────────────────────────────────────────────────────────────── */
export const BLOCK_TYPES = ["slides", "tiles", "products", "feature", "categories", "trust"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];
export const BLOCK_LABEL: Record<BlockType, string> = {
  slides: "Hero banner (auto-slide)", tiles: "Image tiles (small banners / More info)", products: "Products", feature: "Feature (promotion / our story)", categories: "Shop by category", trust: "Trust strip (4 selling points, desktop)",
};

const Img = z.string().refine(isUploadUrl, "Only images uploaded here can be used");
export const TRUST_ICONS = ["flask", "leaf", "shield", "recycle"] as const;
const Link = z.string().refine(isSafeLink, "Use a path like /products or an https:// link");
export const LinkOrNull = Link.nullable();

export const BlockSchemas = {
  slides: z.object({ items: z.array(z.object({ image: Img, alt: z.string().trim().min(1, "Each slide needs alt text: describe the picture").max(120), link: LinkOrNull,
    // desktop text over the picture (all optional: empty = picture only, as before)
    eyebrow: z.string().trim().max(40).optional(), title: z.string().trim().max(60).optional(), text: z.string().trim().max(120).optional(), button: z.string().trim().max(30).optional() })).max(12) }),
  tiles: z.object({ heading: z.string().trim().max(40).default(""), columns: z.union([z.literal(2), z.literal(3)]), items: z.array(z.object({ image: Img.nullable(), title: z.string().trim().min(1, "Each tile needs a title").max(60), link: Link, text: z.string().trim().max(100).optional(), button: z.string().trim().max(30).optional() })).max(12) }),
  products: z.object({
    title: z.string().trim().min(1, "Give the section a title").max(60), mode: z.enum(["newest", "manual"]), limit: z.number().int("Show a whole number of products").min(2, "Show at least 2 products").max(8, "Show at most 8 products"),
    productIds: z.array(z.number().int().positive()).max(8), viewAll: LinkOrNull,
  }),
  feature: z.object({ heading: z.string().trim().max(40).default(""), image: Img.nullable(), title: z.string().trim().min(1, "Give the section a title").max(80), text: z.string().trim().max(400), button: z.string().trim().max(30), link: LinkOrNull }),
  categories: z.object({ title: z.string().trim().min(1, "Give the section a title").max(60) }),
  trust: z.object({ items: z.array(z.object({ icon: z.enum(TRUST_ICONS), title: z.string().trim().min(1, "Each point needs a title").max(40), text: z.string().trim().max(60) })).max(4) }),
} as const;

export type BlockConfig<T extends BlockType> = z.infer<(typeof BlockSchemas)[T]>;
export type Block = { [T in BlockType]: { id: number; type: T; label: string; config: BlockConfig<T> } }[BlockType];

/** What a freshly added block of each type starts as. */
export const DEFAULT_CONFIG: { [T in BlockType]: BlockConfig<T> } = {
  slides: { items: [] },
  tiles: { heading: "", columns: 2, items: [] },
  products: { title: "New arrivals", mode: "newest", limit: 4, productIds: [], viewAll: "/products" },
  feature: { heading: "", image: null, title: "Our story", text: "", button: "", link: null },
  categories: { title: "Shop by category" },
  trust: { items: [] },
};

/** A stored block → a typed block, or null when its config is broken (the home page just skips it). */
export function parseBlock(row: { id: number; type: string; label: string; config: unknown }): Block | null {
  if (!(BLOCK_TYPES as readonly string[]).includes(row.type)) return null;
  const type = row.type as BlockType;
  const p = BlockSchemas[type].safeParse(row.config);
  return p.success ? ({ id: row.id, type, label: row.label, config: p.data } as Block) : null;
}
