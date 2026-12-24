import test from "node:test";
import assert from "node:assert/strict";

import {
  getCountryCode,
  getCountryFill,
  getCountryName,
} from "../src/services/countryDiscovery.ts";

test("country colours reflect station density", () => {
  assert.equal(getCountryFill(0), "#dedfd5");
  assert.equal(getCountryFill(1), "#c8cebd");
  assert.equal(getCountryFill(10), "#c8cebd");
  assert.equal(getCountryFill(11), "#9da88d");
  assert.equal(getCountryFill(50), "#9da88d");
  assert.equal(getCountryFill(51), "#74836e");
  assert.equal(getCountryFill(200), "#74836e");
  assert.equal(getCountryFill(201), "#495b4b");
});

test("reads Natural Earth country codes", () => {
  assert.equal(getCountryCode({ ISO_A2_EH: "CA" }), "CA");
});

test("falls back when the primary country code is invalid", () => {
  assert.equal(
    getCountryCode({
      ISO_A2_EH: "-99",
      ISO_A2: "FR",
    }),
    "FR",
  );
});

test("rejects missing or invalid country codes", () => {
  assert.equal(getCountryCode(null), null);
  assert.equal(getCountryCode({}), null);
  assert.equal(getCountryCode({ ISO_A2: "-99" }), null);
});

test("returns readable country names", () => {
  assert.equal(getCountryName("CA"), "Canada");
  assert.equal(getCountryName("GB"), "United Kingdom");
  assert.equal(getCountryName("GH"), "Ghana");
});
