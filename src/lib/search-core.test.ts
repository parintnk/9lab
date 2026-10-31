import assert from "node:assert/strict";
import { test } from "node:test";
import { likePattern, parseSearchQuery, sortCards } from "./search-core.ts";

test("parseSearchQuery cleans input", () => {
  assert.deepEqual(parseSearchQuery({}), { q: "", sort: "best", category: null, skin: null, min: null, max: null, inStock: false });
  const r = parseSearchQuery({ q: "  serum ", sort: "price_asc", category: "face", skin: "oily", min: "100", max: "x", stock: "1" });
  assert.deepEqual(r, { q: "serum", sort: "price_asc", category: "face", skin: "oily", min: 100, max: null, inStock: true });
  assert.equal(parseSearchQuery({ skin: "bogus" }).skin, null);
  assert.equal(parseSearchQuery({ sort: "top_rated" }).sort, "best");
  assert.equal(parseSearchQuery({ q: "a".repeat(500) }).q.length, 100);
  assert.equal(parseSearchQuery({ q: ["a", "b"], min: "-5" }).q, "a");
  assert.equal(parseSearchQuery({ min: "-5" }).min, null);
});

test("likePattern escapes wildcards", () => {
  assert.equal(likePattern("50%_a\\b"), "%50\\%\\_a\\\\b%");
});

test("sortCards", () => {
  const c = [{ id: 1, price: 300 }, { id: 2, price: 100 }, { id: 3, price: 200 }];
  const ids = (s: Parameters<typeof sortCards>[1]) => sortCards(c, s, new Map([[3, 9], [1, 2]])).map((x) => x.id);
  assert.deepEqual(ids("best"), [3, 1, 2]);
  const rated = new Map([[1, { avg: 4.5, count: 2 }], [2, { avg: 4.5, count: 9 }]]);
  assert.deepEqual(sortCards(c, "top", new Map(), rated).map((x) => x.id), [2, 1, 3]);
  assert.deepEqual(ids("newest"), [3, 2, 1]);
  assert.deepEqual(ids("price_asc"), [2, 3, 1]);
  assert.deepEqual(ids("price_desc"), [1, 3, 2]);
});
