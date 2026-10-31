import assert from "node:assert/strict";
import { test } from "node:test";
import { toTwMobile } from "./phone.ts";

test("toTwMobile", () => {
  assert.equal(toTwMobile("0912 345 678"), "+886912345678");
  assert.equal(toTwMobile("+886912345678"), "+886912345678");
  assert.equal(toTwMobile("02 2345 6789"), null); // landline
  assert.equal(toTwMobile("+66812345678"), null); // not TW
  assert.equal(toTwMobile("123"), null);
});
