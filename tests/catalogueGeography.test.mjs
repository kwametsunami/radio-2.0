import test from "node:test";
import assert from "node:assert/strict";

import { searchCatalogue } from "../netlify/lib/catalogue.ts";

import { searchCatalogueGeography } from "../netlify/lib/catalogueGeography.ts";

import { createStationHandler } from "../netlify/functions/stations.ts";

const at = "2026-12-23T05:06:00.000Z";

const station = (id, location, countryCode, healthy = true) => ({
  id,
  name: id,
  tags: ["jazz"],
  location,
  countryCode,
  clickCount: 1,
  lastCheckOk: healthy,
  bitrateKbps: 128,
});

const catalogue = {
  schemaVersion: 1,
  generatedAt: at,
  stations: [
    station("Toronto", { latitude: 43.65, longitude: -79.38 }, "CA"),
    station("Tokyo", { latitude: 35.68, longitude: 139.69 }, "JP"),
    station("Canada only", null, "CA"),
    station("Unknown", null, null),
    station("Offline", { latitude: 0, longitude: 0 }, "GH", false),
  ],
};

test("geography includes matches beyond the current page", () => {
  const params = new URLSearchParams("limit=1&offset=1");

  const result = searchCatalogueGeography(catalogue, params);

  assert.equal(searchCatalogue(catalogue, params).stations.length, 1);

  assert.equal(result.total, 4);
  assert.equal(result.points.length, 2);

  assert.deepEqual(result.counts, {
    precise: 2,
    countryOnly: 1,
    unlocated: 1,
  });

  assert.deepEqual(result.countries[0], {
    countryCode: "CA",
    total: 2,
    precise: 1,
    countryOnly: 1,
  });
});

test("solar search and geography agree", () => {
  const params = new URLSearchParams({
    solar: "daylight",
    solarAt: at,
  });

  const result = searchCatalogueGeography(catalogue, params);

  assert.equal(result.total, searchCatalogue(catalogue, params).total);

  assert.deepEqual(
    result.points.map((point) => point.id),
    ["Tokyo"],
  );
});

test("country discovery includes stations without coordinates", () => {
  const params = new URLSearchParams("countrycode=CA");

  const result = searchCatalogueGeography(catalogue, params);

  assert.equal(result.total, 2);
  assert.equal(result.points.length, 1);
  assert.equal(result.counts.countryOnly, 1);
});

test("API returns geography independently of pagination", async () => {
  const handler = createStationHandler(async () => catalogue);

  const response = await handler(
    new Request("http://localhost/stations?view=geography&limit=1"),
  );

  assert.equal(response.status, 200);

  assert.equal((await response.json()).points.length, 2);
});

test("solar station requests reach the catalogue", async () => {
  const handler = createStationHandler(async () => catalogue);

  const params = new URLSearchParams({
    solar: "daylight",
    solarAt: at,
  });

  const response = await handler(
    new Request(`http://localhost/stations?${params}`),
  );

  assert.equal(response.status, 200);
  assert.equal((await response.json()).total, 1);
});

test("rejects invalid discovery views", async () => {
  const handler = createStationHandler(async () => catalogue);

  const response = await handler(
    new Request("http://localhost/stations?view=invalid"),
  );

  assert.equal(response.status, 400);
});
