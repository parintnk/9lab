import assert from "node:assert/strict";
import { test } from "node:test";
import { HISTORY_MAX, parseHistory, pushHistory } from "./history-core.ts";

test("pushHistory: newest first, no duplicates, capped", () => {
  assert.deepEqual(pushHistory([1, 2, 3], 2), [2, 1, 3]);
  assert.deepEqual(pushHistory([], 5), [5]);
  const full = Array.from({ length: HISTORY_MAX }, (_, i) => i + 1);
  const next = pushHistory(full, 99);
  assert.equal(next.length, HISTORY_MAX);
  assert.equal(next[0], 99);
  assert.equal(next.includes(HISTORY_MAX), false);
});

test("parseHistory: junk is dropped", () => {
  assert.deepEqual(parseHistory("[3,1,3,\"x\",-2,1.5,null]"), [3, 1]);
  assert.deepEqual(parseHistory("not json"), []);
  assert.deepEqual(parseHistory({}), []);
  assert.equal(parseHistory(Array.from({ length: 50 }, (_, i) => i + 1)).length, HISTORY_MAX);
});
