import assert from "node:assert/strict";
import { test } from "node:test";
import { addressLine, districtsOf, isDistrictOf, TW_CITIES, TW_DISTRICTS } from "./tw.ts";

test("every city has districts; 368 townships in total (Ministry of the Interior)", () => {
  assert.equal(Object.keys(TW_DISTRICTS).length, TW_CITIES.length);
  for (const c of TW_CITIES) assert.ok(districtsOf(c).length > 0, c);
  assert.equal(TW_CITIES.reduce((s, c) => s + districtsOf(c).length, 0), 368);
});

test("district names are unique inside a city, zips are 3 digits, names present", () => {
  for (const c of TW_CITIES) {
    const d = districtsOf(c);
    assert.equal(new Set(d.map((x) => x.zh)).size, d.length, c);
    for (const x of d) assert.ok(/^\d{3}$/.test(x.zip) && x.zh && x.en, `${c} ${x.zh}`);
  }
});

test("isDistrictOf accepts a real pair and rejects a wrong city, English text and unknown input", () => {
  assert.ok(isDistrictOf("Taipei City", "大安區"));
  assert.ok(!isDistrictOf("Kaohsiung City", "大安區"));
  assert.ok(!isDistrictOf("Taipei City", "Daan Dist."));
  assert.ok(!isDistrictOf("Nowhere", "大安區") && !isDistrictOf("Taipei City", ""));
  assert.ok(!isDistrictOf("Taipei City", "東沙群島") && !isDistrictOf("Kaohsiung City", "東沙群島")); // islands are not delivery districts
});

test("addressLine is Chinese city + district + street", () => {
  assert.equal(addressLine("Taipei City", "中正區", "忠孝東路一段1號"), "臺北市中正區忠孝東路一段1號");
});
