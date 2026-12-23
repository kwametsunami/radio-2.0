import test from "node:test";
import assert from "node:assert/strict";
import {
  scoreStationTag,
  getPopularityBoost,
} from "../netlify/lib/stationRelevance.ts";

test("prioritizes dedicated genre stations", () => {
  const focused = {
    name: "Radio Swiss Jazz",
    tags: ["jazz"],
  };

  const eclectic = {
    name: "Eclectic Radio",
    tags: ["jazz", "pop", "rock", "indie", "soul"],
  };

  assert.ok(
    scoreStationTag(focused, "jazz") > scoreStationTag(eclectic, "jazz"),
  );
});

test("ranks seasonal stations below dedicated genre stations", () => {
  const jazz = {
    name: "Jazz London Radio",
    tags: ["jazz"],
  };

  const christmas = {
    name: "Christmas FM",
    tags: ["christmas", "holiday", "jazz"],
  };

  assert.ok(scoreStationTag(jazz, "jazz") > scoreStationTag(christmas, "jazz"));
});

test("does not penalize explicitly requested seasonal stations", () => {
  const station = {
    name: "Christmas FM",
    tags: ["christmas", "holiday"],
  };

  assert.ok(scoreStationTag(station, "christmas") >= 100);
});

test("finds stations with incomplete genre tags", () => {
  const station = {
    name: "Jazz Sakura",
    tags: [],
  };

  assert.ok(scoreStationTag(station, "jazz") > 0);
});

test("rejects unrelated stations", () => {
  const station = {
    name: "Rock Radio",
    tags: ["rock", "metal"],
  };

  assert.equal(scoreStationTag(station, "jazz"), null);
});

test("prioritizes exact tags over partial matches", () => {
  const exact = {
    name: "Radio One",
    tags: ["jazz"],
  };

  const partial = {
    name: "Radio Two",
    tags: ["jazzfunk"],
  };

  assert.ok(scoreStationTag(exact, "jazz") > scoreStationTag(partial, "jazz"));
});

test("rewards popular stations with similar relevance", () => {
  const popular = 172 + getPopularityBoost(386);
  const obscure = 175 + getPopularityBoost(4);

  assert.ok(popular > obscure);
});

test("caps the popularity bonus", () => {
  assert.equal(getPopularityBoost(1000000), 45);
});

test("handles missing and negative popularity", () => {
  assert.equal(getPopularityBoost(null), 0);
  assert.equal(getPopularityBoost(-10), 0);
});

test("popularity does not overpower highly relevant results", () => {
  const relevant = 175 + getPopularityBoost(5);
  const unrelated = 35 + getPopularityBoost(100000);

  assert.ok(relevant > unrelated);
});
