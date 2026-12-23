import test from "node:test";
import assert from "node:assert/strict";

import {
  matchesSolarMode,
  readSolarFilter,
} from "../src/services/solarDiscovery.ts";

import { getSolarPosition } from "../src/services/solarPosition.ts";

import { searchCatalogue } from "../netlify/lib/catalogue.ts";

const sun = {
  latitude: 0,
  longitude: 0,
};

const location = (longitude) => ({
  latitude: 0,
  longitude,
});

test("identifies the sunrise region", () => {
  assert.equal(matchesSolarMode(location(-90), "sunrise", sun), true);

  assert.equal(matchesSolarMode(location(90), "sunrise", sun), false);
});

test("identifies the sunset region", () => {
  assert.equal(matchesSolarMode(location(90), "sunset", sun), true);
});

test("distinguishes daylight and night", () => {
  assert.equal(matchesSolarMode(location(0), "daylight", sun), true);

  assert.equal(matchesSolarMode(location(180), "night", sun), true);
});

test("preserves unlocated stations in all mode", () => {
  assert.equal(matchesSolarMode(null, "all", sun), true);

  assert.equal(matchesSolarMode(null, "night", sun), false);
});

test("rejects invalid solar modes", () => {
  assert.throws(() => readSolarFilter(new URLSearchParams("solar=invalid")));
});

test("requires a valid search timestamp", () => {
  assert.throws(() => readSolarFilter(new URLSearchParams("solar=sunrise")));
});

test("does not invent a sunrise during polar day", () => {
  assert.equal(
    matchesSolarMode({ latitude: 70, longitude: -170 }, "sunrise", {
      latitude: 23.4,
      longitude: 0,
    }),
    false,
  );
});

test("filters the catalogue before pagination", () => {
  const at = "2026-12-23T05:06:00.000Z";
  const position = getSolarPosition(new Date(at));

  const station = (id, location, clickCount) => ({
    id,
    name: id,
    location,
    clickCount,
    lastCheckOk: true,
    bitrateKbps: 128,
  });

  const catalogue = {
    schemaVersion: 1,
    generatedAt: at,
    stations: [
      station("night", location(position.longitude - 180), 100),
      station("unknown", null, 90),
      station("day", location(position.longitude), 1),
    ],
  };

  const result = searchCatalogue(
    catalogue,
    new URLSearchParams({
      solar: "daylight",
      solarAt: at,
      limit: "1",
    }),
  );

  assert.equal(result.total, 1);
  assert.equal(result.stations[0].id, "day");
});

test("excludes twilight from night discovery", () => {
  assert.equal(matchesSolarMode(location(-94), "night", sun), false);

  assert.equal(matchesSolarMode(location(-100), "night", sun), true);
});
