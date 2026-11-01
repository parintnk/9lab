import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_CONFIG, DEFAULT_POPUP, BLOCK_TYPES, isSafeLink, parseAnnouncement, parseBlock, parsePageBody, parsePopup, parseSocial, popupVersion, shouldShowPopup, visibleLinks,
} from "./content-core.ts";

const UP = "/uploads/3f2b6c1e-0000-4000-8000-000000000000.webp";

test("isSafeLink: internal paths and https are fine", () => {
  for (const ok of ["/", "/products", "/products?category=serum", "/pages/about#top", "https://example.com", "https://www.instagram.com/9lab", "https://lin.ee/abc?x=1"]) assert.ok(isSafeLink(ok), ok);
});

test("isSafeLink: anything that runs code or leaves through a side door is refused", () => {
  for (const bad of ["", " ", "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<script>1</script>", "vbscript:x", "http://example.com", "//evil.com", "//evil.com/x",
    "/\\evil.com", "\\\\evil.com", "/ products", "/pro\nducts", "/a\tb", "https://", "https:///x", "ftp://x", "mailto:a@b.c", "tel:+886", "products", "x".repeat(301), null, undefined, 5, {}])
    assert.equal(isSafeLink(bad), false, String(bad));
});

test("parseAnnouncement: tolerant, trims, drops empties and unsafe links, caps the list", () => {
  assert.deepEqual(parseAnnouncement(undefined), []);
  assert.deepEqual(parseAnnouncement("junk"), []);
  assert.deepEqual(parseAnnouncement({ items: [{ text: "  Free shipping over NT$1,500  ", link: "/products" }, { text: "", link: "/x" }, { text: "Sale", link: "javascript:alert(1)" }, null, 5] }),
    [{ text: "Free shipping over NT$1,500", link: "/products" }, { text: "Sale", link: null }]);
  assert.equal(parseAnnouncement({ items: Array.from({ length: 50 }, (_, i) => ({ text: `n${i}` })) }).length, 10);
  assert.equal(parseAnnouncement({ items: [{ text: "x".repeat(500) }] })[0].text.length, 120);
});

test("parsePopup: defaults fill the gaps, only strict `true` enables it, unsafe link falls back", () => {
  assert.deepEqual(parsePopup(undefined), DEFAULT_POPUP);
  assert.equal(parsePopup({ enabled: "yes" }).enabled, false);
  assert.equal(parsePopup({ enabled: true }).enabled, true);
  assert.equal(parsePopup({ title: "  Hi  ", link: "javascript:1" }).title, "Hi");
  assert.equal(parsePopup({ link: "javascript:1" }).link, "/login");
  assert.equal(parsePopup({ link: "/products" }).link, "/products");
});

test("parseSocial: https URLs only", () => {
  assert.deepEqual(parseSocial({ instagram: "https://instagram.com/9lab", line: "https://lin.ee/x" }), { instagram: "https://instagram.com/9lab", line: "https://lin.ee/x" });
  assert.deepEqual(parseSocial({ instagram: "/internal", line: "javascript:1" }), { instagram: "", line: "" });
  assert.deepEqual(parseSocial(null), { instagram: "", line: "" });
});

test("popup: shown first time, quiet for 7 days, shown again when the wording changes", () => {
  const v1 = popupVersion(DEFAULT_POPUP), v2 = popupVersion({ ...DEFAULT_POPUP, title: "New title" });
  assert.notEqual(v1, v2); assert.equal(v1, popupVersion({ ...DEFAULT_POPUP }));
  const day = 86_400_000, t0 = 1_000_000_000_000;
  assert.equal(shouldShowPopup(null, t0, v1), true);
  assert.equal(shouldShowPopup({ at: t0, v: v1 }, t0 + 6 * day + 86_399_000, v1), false);
  assert.equal(shouldShowPopup({ at: t0, v: v1 }, t0 + 7 * day, v1), true);
  assert.equal(shouldShowPopup({ at: t0, v: v1 }, t0 + day, v2), true);
  assert.equal(shouldShowPopup({ at: "x" as never, v: v1 }, t0, v1), true); // garbage in localStorage
});

test("visibleLinks: links to unpublished content pages are hidden, others stay", () => {
  const links = [{ href: "/pages/about" }, { href: "/pages/faq" }, { href: "/products" }, { href: "https://x.example" }, { href: "/pages/privacy-policy" }];
  assert.deepEqual(visibleLinks(links, new Set(["about", "privacy-policy"])).map((l) => l.href), ["/pages/about", "/products", "https://x.example", "/pages/privacy-policy"]);
  assert.deepEqual(visibleLinks(links, new Set()).map((l) => l.href), ["/products", "https://x.example"]);
});

test("parsePageBody: paragraphs, headings, bullets — and HTML stays plain text", () => {
  assert.deepEqual(parsePageBody("## Shipping\nWe ship in 2–4 days.\nFree over NT$1,500.\n\n- 7-ELEVEN\n- Home delivery\n\nThanks!"), [
    { kind: "h2", text: "Shipping" }, { kind: "p", text: "We ship in 2–4 days.\nFree over NT$1,500." }, { kind: "ul", items: ["7-ELEVEN", "Home delivery"] }, { kind: "p", text: "Thanks!" },
  ]);
  assert.deepEqual(parsePageBody("<script>alert(1)</script>\n<b>bold</b>"), [{ kind: "p", text: "<script>alert(1)</script>\n<b>bold</b>" }]);
  assert.deepEqual(parsePageBody("\r\n\r\n"), []);
  assert.deepEqual(parsePageBody("##\n## \n-\n- "), [{ kind: "p", text: "##\n##\n-\n-" }]); // bare markers with no text are just text
  assert.deepEqual(parsePageBody("intro\n- a\n- b\noutro"), [{ kind: "p", text: "intro" }, { kind: "ul", items: ["a", "b"] }, { kind: "p", text: "outro" }]);
});

test("blocks: every default config is valid for its own type", () => {
  for (const t of BLOCK_TYPES) assert.ok(parseBlock({ id: 1, type: t, label: "", config: DEFAULT_CONFIG[t] }), t);
});

test("blocks: broken config, unknown type, external images and unsafe links → skipped (null)", () => {
  const b = (type: string, config: unknown) => parseBlock({ id: 1, type, label: "x", config });
  assert.equal(b("nonsense", {}), null);
  assert.equal(b("slides", null), null);
  assert.equal(b("slides", { items: [{ image: "https://evil.example/x.png", alt: "a", link: null }] }), null);
  assert.equal(b("slides", { items: [{ image: UP, alt: "", link: null }] }), null);                       // alt is required
  assert.equal(b("slides", { items: [{ image: UP, alt: "a", link: "javascript:alert(1)" }] }), null);
  assert.ok(b("slides", { items: [{ image: UP, alt: "Autumn", link: "/products" }] }));
  assert.equal(b("tiles", { columns: 4, items: [] }), null);
  assert.equal(b("tiles", { columns: 3, items: [{ image: null, title: "Stores", link: "//evil.com" }] }), null);
  assert.ok(b("tiles", { columns: 3, items: [{ image: null, title: "Stores", link: "/pages/stores" }] }));
  assert.equal(b("products", { title: "New", mode: "newest", limit: 1, productIds: [], viewAll: null }), null);   // limit 2–8
  assert.equal(b("products", { title: "New", mode: "random", limit: 4, productIds: [], viewAll: null }), null);
  assert.equal(b("products", { title: "New", mode: "manual", limit: 4, productIds: [1, 2, 3, 4, 5, 6, 7, 8, 9], viewAll: null }), null);
  assert.equal(b("feature", { image: null, title: "", text: "", button: "", link: null }), null);
  assert.equal(b("categories", { title: "   " }), null);
  // desktop text fields are optional (old configs keep working), trust is max 4 with known icons
  assert.ok(b("slides", { items: [{ image: UP, alt: "a", link: null, title: "Oil-Control", button: "Shop Now" }] }));
  assert.equal(b("slides", { items: [{ image: UP, alt: "a", link: null, title: "x".repeat(61) }] }), null);
  assert.ok(b("trust", { items: [{ icon: "flask", title: "Evidence-based", text: "Visible results" }] }));
  assert.equal(b("trust", { items: [{ icon: "star", title: "x", text: "" }] }), null);
  assert.equal(b("trust", { items: Array(5).fill({ icon: "leaf", title: "x", text: "" }) }), null);
  assert.equal(b("categories", "string"), null);
});
