import assert from "node:assert/strict";
import { test } from "node:test";
import { canReview, parseReviewQuery, reviewerName, reviewProblem, summarize } from "./review-core.ts";

test("parseReviewQuery", () => {
  assert.deepEqual(parseReviewQuery({}), { stars: null, photos: false, sort: "latest", n: 5 });
  assert.deepEqual(parseReviewQuery({ stars: "4", photos: "1", rsort: "top", n: "15" }), { stars: 4, photos: true, sort: "top", n: 15 });
  assert.equal(parseReviewQuery({ stars: "9" }).stars, null);
  assert.equal(parseReviewQuery({ stars: "0" }).stars, null);
  assert.equal(parseReviewQuery({ n: "-3" }).n, 5);
  assert.equal(parseReviewQuery({ n: "99999" }).n, 500);
  assert.equal(parseReviewQuery({ rsort: "x" }).sort, "latest");
});

test("summarize", () => {
  assert.deepEqual(summarize([]), { avg: 0, count: 0 });
  assert.deepEqual(summarize([5, 4, 4]), { avg: 4.3, count: 3 });
});

test("reviewerName hides the rest", () => {
  assert.equal(reviewerName("Mei", "Lin"), "Mei L.");
  assert.equal(reviewerName("Mei", null), "Mei");
  assert.equal(reviewerName(null, null), "Customer");
  assert.equal(reviewerName(" ", "x"), "Customer X.");
});

test("canReview: buyers once", () => {
  assert.equal(canReview(true, false), true);
  assert.equal(canReview(false, false), false);
  assert.equal(canReview(true, true), false);
});

test("reviewProblem", () => {
  const ok = (u: string) => u.startsWith("/uploads/");
  const base = { rating: 5, body: "Lovely cream", photos: [] as string[] };
  assert.equal(reviewProblem(base, ok), null);
  for (const rating of [0, 6, 2.5, "5", null]) assert.ok(reviewProblem({ ...base, rating }, ok));
  assert.ok(reviewProblem({ ...base, body: "hey" }, ok));
  assert.ok(reviewProblem({ ...base, body: "   hi   " }, ok));
  assert.ok(reviewProblem({ ...base, body: "x".repeat(1001) }, ok));
  assert.ok(reviewProblem({ ...base, photos: ["/uploads/a", "/uploads/b", "/uploads/c", "/uploads/d", "/uploads/e"] }, ok));
  assert.ok(reviewProblem({ ...base, photos: ["https://evil.com/x.png"] }, ok));
});
