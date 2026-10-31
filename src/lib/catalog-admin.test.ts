import assert from "node:assert/strict";
import { test } from "node:test";
import { categoryTree, descendantIds, isReorder, isUploadUrl, parseProductQuery, slugify, SLUG, variantProblem, wouldCycle } from "./catalog-admin.ts";

test("slugify: ascii, accents folded, junk collapsed; non-latin names give an empty slug", () => {
  assert.equal(slugify("Ceramide Barrier Repair Cream"), "ceramide-barrier-repair-cream");
  assert.equal(slugify("  Crème  Hydratante!! 50ml "), "creme-hydratante-50ml");
  assert.equal(slugify("維他命C"), "c");
  assert.equal(slugify("修護霜"), "");
  assert.ok(SLUG.test("a-b-1")); for (const bad of ["", "-a", "a-", "A", "a_b", "a b", "a--b"]) assert.equal(SLUG.test(bad), false, bad);
});

test("variantProblem: price, stock and compare-at rules", () => {
  const ok = { name: "30 ml", price: 980, compareAtPrice: null, stock: 5 };
  assert.equal(variantProblem(ok), null);
  assert.equal(variantProblem({ ...ok, compareAtPrice: 1200 }), null);
  assert.ok(variantProblem({ ...ok, name: "  " }));
  for (const price of [0, -5, 1.5, 1_000_001]) assert.ok(variantProblem({ ...ok, price }), String(price));
  for (const stock of [-1, 2.5, 100_001]) assert.ok(variantProblem({ ...ok, stock }), String(stock));
  assert.equal(variantProblem({ ...ok, stock: 0 }), null);
  assert.ok(variantProblem({ ...ok, compareAtPrice: 980 }));  // must be higher than the price
  assert.ok(variantProblem({ ...ok, compareAtPrice: 500 }));
});

test("isUploadUrl: only our own /uploads/<uuid>.webp", () => {
  assert.ok(isUploadUrl("/uploads/3f2b6c1e-0000-4000-8000-000000000000.webp"));
  for (const bad of ["https://evil.example/x.png", "//evil.example/x.webp", "/uploads/../x.webp", "/uploads/a.webp", "javascript:alert(1)", "", null, 5,
    "/uploads/3f2b6c1e-0000-4000-8000-000000000000.webp?x=1", "http://localhost/uploads/3f2b6c1e-0000-4000-8000-000000000000.webp"]) assert.equal(isUploadUrl(bad), false, String(bad));
});

test("isReorder: same items in any order is fine; adding, dropping or duplicating is not", () => {
  assert.ok(isReorder(["a", "b", "c"], ["c", "a", "b"]));
  assert.ok(isReorder([], []));
  assert.equal(isReorder(["a", "b"], ["a"]), false);          // dropped one
  assert.equal(isReorder(["a", "b"], ["a", "b", "c"]), false); // smuggled one in
  assert.equal(isReorder(["a", "b"], ["a", "a"]), false);      // duplicate
  assert.equal(isReorder([1, 2, 3], [1, 2, 4]), false);        // different member
});

const cats = [
  { id: 1, parentId: null, sort: 0 }, { id: 2, parentId: 1, sort: 0 }, { id: 3, parentId: 2, sort: 0 },
  { id: 4, parentId: 1, sort: 1 }, { id: 5, parentId: null, sort: 1 },
];
test("descendantIds + wouldCycle", () => {
  assert.deepEqual(descendantIds(cats, 1).sort(), [2, 3, 4]);
  assert.deepEqual(descendantIds(cats, 5), []);
  assert.equal(wouldCycle(cats, 1, 3), true);   // under its own grandchild
  assert.equal(wouldCycle(cats, 1, 1), true);   // under itself
  assert.equal(wouldCycle(cats, 3, 5), false);
  assert.equal(wouldCycle(cats, 1, null), false);
  // a corrupt loop in the data must not hang
  assert.deepEqual(descendantIds([{ id: 1, parentId: 2 }, { id: 2, parentId: 1 }], 1), [2]);
});

test("categoryTree: depth-first with depth; nothing is lost even with a missing parent", () => {
  assert.deepEqual(categoryTree(cats).map((c) => [c.id, c.depth]), [[1, 0], [2, 1], [3, 2], [4, 1], [5, 0]]);
  const odd = categoryTree([{ id: 7, parentId: 99, sort: 0 }, { id: 8, parentId: null, sort: 0 }]);
  assert.deepEqual(odd.map((c) => c.id).sort(), [7, 8]);
});

test("parseProductQuery: defaults for bad input", () => {
  assert.deepEqual(parseProductQuery({}), { tab: "all", q: "", page: 1 });
  assert.deepEqual(parseProductQuery({ status: "low_stock", q: " cream ", page: "2" }), { tab: "low_stock", q: "cream", page: 2 });
  assert.deepEqual(parseProductQuery({ status: "x", page: "0" }), { tab: "all", q: "", page: 1 });
});

test("catCrumbs / catOptions", async () => {
  const { catCrumbs, catOptions } = await import("./catalog-admin.ts");
  const cats = [
    { id: 1, parentId: null, sort: 0, slug: "face", name: "Face" },
    { id: 2, parentId: 1, sort: 0, slug: "serum", name: "Serum" },
    { id: 3, parentId: 2, sort: 0, slug: "vit-c", name: "Vitamin C" },
  ];
  assert.deepEqual(catCrumbs(cats, 3), [{ label: "Face", href: "/products?category=face" }, { label: "Serum", href: "/products?category=serum" }, { label: "Vitamin C" }]);
  assert.deepEqual(catCrumbs(cats, 1), [{ label: "Face" }]);
  assert.deepEqual(catCrumbs(cats, 99), []);
  assert.deepEqual(catCrumbs([{ id: 1, parentId: 2, slug: "a", name: "A" }, { id: 2, parentId: 1, slug: "b", name: "B" }], 1).length, 2); // a loop can't hang it
  assert.deepEqual(catOptions(cats).map((c) => [c.slug, c.depth]), [["face", 0], ["serum", 1], ["vit-c", 2]]);
});
