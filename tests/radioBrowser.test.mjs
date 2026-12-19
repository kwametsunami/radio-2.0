import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildSearchParams,
  searchStations,
} from "../netlify/lib/radioBrowser.ts";

import handler from "../netlify/functions/stations.ts";

const station = {
  stationuuid: "test-station",
  name: "Test Jazz FM",
  url: "https://example.com/stream.mp3",
  bitrate: 128,
};

test("builds valid API search parameters", () => {
  const params = buildSearchParams(
    new URLSearchParams("tag=jazz&bitrateMin=128&countrycode=jp"),
  );

  assert.equal(params.get("tag"), "jazz");
  assert.equal(params.get("bitrateMin"), "128");
  assert.equal(params.get("countrycode"), "JP");
  assert.equal(params.get("limit"), "50");
  assert.equal(params.get("hidebroken"), "true");
});

test("rejects excessive page sizes", () => {
  assert.throws(() => buildSearchParams(new URLSearchParams("limit=10000")));
});

test("fails over to another server", async () => {
  let attempts = 0;

  const result = await searchStations(
    buildSearchParams(new URLSearchParams("tag=jazz")),
    {
      mirrors: [
        "first.api.radio-browser.info",
        "second.api.radio-browser.info",
      ],
      fetcher: async () => {
        attempts++;

        if (attempts === 1) {
          return new Response(null, { status: 503 });
        }

        return Response.json([station]);
      },
    },
  );

  assert.equal(attempts, 2);
  assert.equal(result.stations[0].name, "Test Jazz FM");
});

test("retries when only one mirror exists", async () => {
  let attempts = 0;

  const result = await searchStations(
    buildSearchParams(new URLSearchParams()),
    {
      mirrors: ["de1.api.radio-browser.info"],
      fetcher: async () => {
        attempts++;

        if (attempts === 1) {
          return new Response(null, { status: 503 });
        }

        return Response.json([station]);
      },
    },
  );

  assert.equal(attempts, 2);
  assert.equal(result.stations.length, 1);
});

test("rejects invalid requests before contacting the API", async () => {
  const response = await handler(
    new Request("http://localhost/stations?limit=-1"),
  );

  assert.equal(response.status, 400);
});

test("rejects unsupported HTTP methods", async () => {
  const response = await handler(
    new Request("http://localhost/stations", {
      method: "POST",
    }),
  );

  assert.equal(response.status, 405);
});
