import test from "node:test";
import assert from "node:assert/strict";

import {
  getSolarPosition,
  getSolarAltitude,
  getNightOpacity,
} from "../src/services/solarPosition.ts";

test("places the sun north during the June solstice", () => {
  const sun = getSolarPosition(new Date("2026-06-21T12:00:00Z"));

  assert.ok(sun.latitude > 23);
  assert.ok(sun.latitude < 24);
});

test("places the sun south during the December solstice", () => {
  const sun = getSolarPosition(new Date("2026-12-21T12:00:00Z"));

  assert.ok(sun.latitude < -23);
  assert.ok(sun.latitude > -24);
});

test("places the sun near the equator at an equinox", () => {
  const sun = getSolarPosition(new Date("2026-03-20T12:00:00Z"));

  assert.ok(Math.abs(sun.latitude) < 2);
});

test("represents direct sunlight", () => {
  const sun = getSolarPosition();

  const altitude = getSolarAltitude(sun.latitude, sun.longitude, sun);

  assert.ok(altitude > 89.99);
});

test("represents the opposite side of Earth as night", () => {
  const sun = getSolarPosition();

  const altitude = getSolarAltitude(-sun.latitude, sun.longitude + 180, sun);

  assert.ok(altitude < -89.99);
});

test("represents summer polar daylight", () => {
  const sun = getSolarPosition(new Date("2026-06-21T12:00:00Z"));

  assert.ok(getSolarAltitude(90, 0, sun) > 0);
  assert.ok(getSolarAltitude(-90, 0, sun) < 0);
});

test("handles the international date line consistently", () => {
  const sun = getSolarPosition();

  const west = getSolarAltitude(30, -180, sun);
  const east = getSolarAltitude(30, 180, sun);

  assert.ok(Math.abs(west - east) < 0.000001);
});

test("gradually darkens as the sun sets", () => {
  assert.equal(getNightOpacity(20), 0);
  assert.equal(getNightOpacity(-20), 0.48);

  assert.ok(getNightOpacity(-6) > getNightOpacity(0));
});
