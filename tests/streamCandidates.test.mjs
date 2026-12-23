import test from "node:test";
import assert from "node:assert/strict";

import {
  getStreamCandidates,
  getPlaybackAttempts,
} from "../src/services/streamCandidates.ts";

const makeStation = (overrides = {}) => ({
  streamUrl: "https://radio.example.com/live.mp3",
  originalStreamUrl: null,
  isHls: false,
  ...overrides,
});

test("returns the primary stream", () => {
  const candidates = getStreamCandidates(makeStation());

  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].source, "primary");
  assert.equal(candidates[0].transport, "native");
});

test("preserves a distinct original stream", () => {
  const candidates = getStreamCandidates(
    makeStation({
      originalStreamUrl: "https://radio.example.com/alternate",
    }),
  );

  assert.equal(candidates.length, 2);
  assert.equal(candidates[1].source, "original");
});

test("removes duplicate stream URLs", () => {
  const candidates = getStreamCandidates(
    makeStation({
      originalStreamUrl: "https://radio.example.com/live.mp3",
    }),
  );

  assert.equal(candidates.length, 1);
});

test("prioritizes HTTPS streams", () => {
  const candidates = getStreamCandidates(
    makeStation({
      streamUrl: "http://radio.example.com/live.mp3",
      originalStreamUrl: "https://radio.example.com/live.mp3",
    }),
  );

  assert.equal(candidates[0].secure, true);
  assert.equal(candidates[1].secure, false);
});

test("detects HLS manifests with query parameters", () => {
  const candidates = getStreamCandidates(
    makeStation({
      streamUrl: "https://radio.example.com/live.m3u8?quality=high",
    }),
  );

  assert.equal(candidates[0].transport, "hls");
});

test("recognizes HLS from station metadata", () => {
  const candidates = getStreamCandidates(
    makeStation({
      streamUrl: "https://radio.example.com/live",
      isHls: true,
    }),
  );

  assert.equal(candidates[0].transport, "hls");
});

test("distinguishes conventional playlists from HLS", () => {
  const candidates = getStreamCandidates(
    makeStation({
      originalStreamUrl: "https://radio.example.com/station.pls",
      isHls: true,
    }),
  );

  assert.equal(candidates[1].transport, "playlist");
});

test("rejects invalid URLs and unsupported protocols", () => {
  const candidates = getStreamCandidates(
    makeStation({
      streamUrl: "invalid-url",
      originalStreamUrl: "ftp://radio.example.com/live",
    }),
  );

  assert.equal(candidates.length, 0);
});

test("rejects URLs containing embedded credentials", () => {
  const candidates = getStreamCandidates(
    makeStation({
      streamUrl: "https://user:password@radio.example.com/live",
    }),
  );

  assert.equal(candidates.length, 0);
});

test("uses native playback for conventional streams", () => {
  const attempts = getPlaybackAttempts(makeStation(), false);

  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].method, "native");
});

test("uses HLS.js when native HLS is unavailable", () => {
  const attempts = getPlaybackAttempts(
    makeStation({
      streamUrl: "https://radio.example.com/live.m3u8",
    }),
    false,
  );

  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].method, "hls-js");
});

test("falls back to HLS.js after native HLS", () => {
  const attempts = getPlaybackAttempts(
    makeStation({
      isHls: true,
    }),
    true,
  );

  assert.deepEqual(
    attempts.map((attempt) => attempt.method),
    ["native", "hls-js"],
  );
});

test("excludes conventional playlist files from playback attempts", () => {
  const attempts = getPlaybackAttempts(
    makeStation({
      originalStreamUrl: "https://radio.example.com/radio.pls",
    }),
    false,
  );

  assert.equal(attempts.length, 1);
});

test("preserves multiple HLS stream addresses", () => {
  const attempts = getPlaybackAttempts(
    makeStation({
      streamUrl: "https://radio.example.com/live.m3u8",
      originalStreamUrl: "https://radio.example.com/backup.m3u8",
    }),
    true,
  );

  assert.equal(attempts.length, 4);
  assert.equal(attempts[0].method, "native");
  assert.equal(attempts[1].method, "hls-js");
});

const makeAlternate = (overrides = {}) => ({
  stationId: "alternate-station",
  streamUrl: "https://radio.example.com/backup.mp3",
  originalStreamUrl: null,
  codec: "MP3",
  bitrateKbps: 128,
  isHls: false,
  ...overrides,
});

test("includes alternate station streams", () => {
  const station = makeStation({
    alternateStreams: [makeAlternate()],
  });

  const candidates = getStreamCandidates(station);

  assert.equal(candidates.length, 2);
  assert.equal(candidates[1].source, "alternate");
});

test("deduplicates alternate stream URLs", () => {
  const station = makeStation({
    alternateStreams: [
      makeAlternate({
        streamUrl: "https://radio.example.com/live.mp3",
      }),
    ],
  });

  assert.equal(getStreamCandidates(station).length, 1);
});

test("uses alternate stream transport independently", () => {
  const station = makeStation({
    alternateStreams: [
      makeAlternate({
        streamUrl: "https://radio.example.com/backup.m3u8",
        isHls: true,
      }),
    ],
  });

  const attempts = getPlaybackAttempts(station, false);

  assert.equal(attempts[0].method, "native");
  assert.equal(attempts[1].method, "hls-js");
});

test("prioritizes secure alternate streams over HTTP streams", () => {
  const station = makeStation({
    streamUrl: "http://radio.example.com/live.mp3",
    alternateStreams: [makeAlternate()],
  });

  const candidates = getStreamCandidates(station);

  assert.equal(candidates[0].source, "alternate");
  assert.equal(candidates[0].secure, true);
});

test("limits playback attempts to four", () => {
  const station = makeStation({
    alternateStreams: Array.from({ length: 10 }, (_, index) =>
      makeAlternate({
        stationId: `alternate-${index}`,
        streamUrl: `https://radio.example.com/backup-${index}.mp3`,
      }),
    ),
  });

  assert.equal(getPlaybackAttempts(station, false).length, 4);
});
