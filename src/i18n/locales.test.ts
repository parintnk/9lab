import assert from "node:assert/strict";
import { test } from "node:test";
import { pickLocale, translate } from "./locales.ts";

test("pickLocale: the saved choice wins", () => {
  assert.equal(pickLocale("zh-Hans", "en-US,en;q=0.9"), "zh-Hans");
  assert.equal(pickLocale("klingon", "zh-TW"), "zh-Hant"); // junk cookie is ignored
});

test("pickLocale: browser languages", () => {
  assert.equal(pickLocale(null, "zh-TW,zh;q=0.9,en;q=0.8"), "zh-Hant");
  assert.equal(pickLocale(null, "zh-HK"), "zh-Hant");
  assert.equal(pickLocale(null, "zh-Hant-TW"), "zh-Hant");
  assert.equal(pickLocale(null, "zh-CN,zh;q=0.9"), "zh-Hans");
  assert.equal(pickLocale(null, "zh-Hans-SG"), "zh-Hans");
  assert.equal(pickLocale(null, "zh"), "zh-Hant");
  assert.equal(pickLocale(null, "en-GB,en;q=0.8"), "en");
  assert.equal(pickLocale(null, "fr,en;q=0.5"), "en");
  assert.equal(pickLocale(null, "th,zh-TW;q=0.4"), "zh-Hant"); // Thai isn't offered: the next supported one
  assert.equal(pickLocale(null, "th"), "en");
  assert.equal(pickLocale(null, "en;q=0.3,zh-CN;q=0.9"), "zh-Hans"); // q beats order
  assert.equal(pickLocale(null, "zh-CN;q=0"), "en"); // q=0 = refused
  assert.equal(pickLocale(), "en");
  assert.equal(pickLocale(null, ";;;,,,"), "en");
});

test("translate: entry, fallback, placeholders", () => {
  const d = { "Cart": "購物車", "Add {n} more": "再買 NT${n}" };
  assert.equal(translate(d, "Cart"), "購物車");
  assert.equal(translate(d, "Missing text"), "Missing text");
  assert.equal(translate(null, "Cart"), "Cart");
  assert.equal(translate(d, "Add {n} more", { n: 471 }), "再買 NT$471");
  assert.equal(translate(d, "Hi, {name}", { name: "Mei" }), "Hi, Mei");
  assert.equal(translate(d, "Hi, {name}"), "Hi, {name}"); // unfilled placeholder stays visible, never throws
  assert.equal(translate({ x: "a{b}" }, "x", { c: 1 }), "a{b}");
});
