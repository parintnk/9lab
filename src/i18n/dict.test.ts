import assert from "node:assert/strict";
import { test } from "node:test";
import zhHans from "./zh-Hans.json" with { type: "json" };
import zhHant from "./zh-Hant.json" with { type: "json" };

// `npm run i18n` regenerates both files; this fails if a translation was left empty or the two drifted apart.
test("every storefront string has a 繁中 and a 简中 translation", () => {
  const empty = Object.entries(zhHant).filter(([, v]) => !v).map(([k]) => k);
  assert.deepEqual(empty, [], "untranslated: run `npm run i18n` and fill src/i18n/zh-Hant.json");
  assert.deepEqual(Object.keys(zhHans).sort(), Object.keys(zhHant).sort(), "run `npm run i18n`");
});
