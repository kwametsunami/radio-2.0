import test from "node:test";
import assert from "node:assert/strict";

import {
  getStationIdentity,
  getArtworkSources,
} from "../src/services/stationIdentity.ts";

const station = {
  id: "station-123",
  name: "Jazz Sakura",
  countryCode: "JP",
  logoUrl: "https://example.com/logo.png",
};

test("generates a deterministic station identity", () => {
  assert.deepEqual(getStationIdentity(station), getStationIdentity(station));
});

test("generates station initials", () => {
  assert.equal(getStationIdentity(station).initials, "JS");
});

test("supports international station names", () => {
  const identity = getStationIdentity({
    ...station,
    name: "東京ラジオ",
  });

  assert.equal(identity.initials, "東京");
});

test("handles an empty station name", () => {
  const identity = getStationIdentity({
    ...station,
    name: "",
  });

  assert.equal(identity.initials, "FM");
});

test("prioritizes curated artwork", () => {
  assert.deepEqual(
    getArtworkSources(station, "https://example.com/curated.png"),
    ["https://example.com/curated.png", "https://example.com/logo.png"],
  );
});

test("rejects insecure and invalid artwork URLs", () => {
  assert.deepEqual(
    getArtworkSources({
      ...station,
      logoUrl: "http://example.com/logo.png",
    }),
    [],
  );

  assert.deepEqual(
    getArtworkSources({
      ...station,
      logoUrl: "invalid-url",
    }),
    [],
  );
});
