import test from "node:test";
import assert from "node:assert/strict";

import {
  buildStationQuery,
  searchStations,
  StationApiError,
} from "../src/services/stationApi.ts";

const emptyResult = {
  stations: [],
  total: 0,
  limit: 50,
  offset: 0,
  hasMore: false,
  catalogueUpdatedAt: "2026-12-19T05:47:50.700Z",
  source: "catalogue",
};

test("builds station search parameters", () => {
  const params = buildStationQuery({
    tag: " jazz ",
    countryCode: "gh",
    bitrateMin: 128,
    limit: 25,
    offset: 50,
  });

  assert.equal(params.get("tag"), "jazz");
  assert.equal(params.get("countrycode"), "GH");
  assert.equal(params.get("bitrateMin"), "128");
  assert.equal(params.get("limit"), "25");
  assert.equal(params.get("offset"), "50");
});

test("omits empty search filters", () => {
  const params = buildStationQuery({
    name: " ",
    tag: "",
    language: "",
  });

  assert.equal(params.has("name"), false);
  assert.equal(params.has("tag"), false);
  assert.equal(params.has("language"), false);
  assert.equal(params.get("limit"), "50");
});

test("returns a valid search response", async () => {
  const result = await searchStations(
    { tag: "jazz" },
    {
      fetcher: async () => Response.json(emptyResult),
    },
  );

  assert.deepEqual(result, emptyResult);
});

test("handles unavailable API responses", async () => {
  await assert.rejects(
    () =>
      searchStations(
        { tag: "jazz" },
        {
          fetcher: async () => new Response(null, { status: 503 }),
        },
      ),
    (error) => error instanceof StationApiError && error.status === 503,
  );
});

test("rejects malformed API responses", async () => {
  await assert.rejects(
    () =>
      searchStations(
        {},
        {
          fetcher: async () => Response.json({ stations: "invalid" }),
        },
      ),
    /Invalid station API response/,
  );
});

test("passes cancellation signals to fetch", async () => {
  const controller = new AbortController();

  await searchStations(
    {},
    {
      signal: controller.signal,
      fetcher: async (url, options) => {
        assert.equal(options.signal, controller.signal);

        return Response.json(emptyResult);
      },
    },
  );
});
