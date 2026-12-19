import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeStation,
  normalizeStations,
} from "../src/services/stationNormalizer.ts";

const station = {
  stationuuid: "station-123",
  changeuuid: "change-456",
  name: "Best FM",
  url: "https://example.com/radio",
  url_resolved: "https://example.com/stream.mp3",
  tags: "pop, hits, oldies",
  countrycode: "sk",
  geo_lat: 48.669,
  geo_long: 19.699,
  bitrate: 128,
  hls: 0,
  lastcheckok: 1,
};

test("normalizes a valid station", () => {
  const result = normalizeStation(station);

  assert.equal(result.id, "station-123");
  assert.equal(result.legacyChangeId, "change-456");
  assert.equal(result.name, "Best FM");
  assert.equal(result.streamUrl, "https://example.com/stream.mp3");
  assert.equal(result.countryCode, "SK");
  assert.equal(result.bitrateKbps, 128);
  assert.equal(result.isHls, false);
  assert.equal(result.lastCheckOk, true);
  assert.deepEqual(result.tags, ["pop", "hits", "oldies"]);
  assert.deepEqual(result.location, {
    latitude: 48.669,
    longitude: 19.699,
  });
});

test("handles missing optional metadata", () => {
  const result = normalizeStation({
    ...station,
    geo_long: null,
  });

  assert.equal(result.logoUrl, null);
  assert.equal(result.location, null);
  assert.deepEqual(result.languages, []);
});

test("rejects invalid coordinates without rejecting the station", () => {
  const result = normalizeStation({
    ...station,
    geo_lat: 200,
  });

  assert.equal(result.location, null);
});

test("accepts zero as a valid coordinate", () => {
  const result = normalizeStation({
    ...station,
    geo_lat: 0,
    geo_long: 0,
  });

  assert.deepEqual(result.location, {
    latitude: 0,
    longitude: 0,
  });
});

test("falls back to the original stream URL", () => {
  const result = normalizeStation({
    ...station,
    url_resolved: "",
  });

  assert.equal(result.streamUrl, station.url);
});

test("rejects unsupported stream URL protocols", () => {
  assert.equal(
    normalizeStation({
      ...station,
      url: "javascript:alert(1)",
      url_resolved: "",
    }),
    null,
  );
});

test("rejects stations without an identity", () => {
  assert.equal(
    normalizeStation({
      ...station,
      stationuuid: "",
    }),
    null,
  );
});

test("filters invalid stations from a result set", () => {
  const results = normalizeStations([station, null, {}]);

  assert.equal(results.length, 1);
});

test("rejects malformed API responses", () => {
  assert.throws(() => normalizeStations({}), TypeError);
});
