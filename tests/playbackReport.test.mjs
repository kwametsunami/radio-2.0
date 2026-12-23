import test from "node:test";
import assert from "node:assert/strict";

import {
  getStreamHost,
  getPlaybackEvidence,
} from "../scripts/lib/playback-report.mjs";

test("extracts the streaming hostname", () => {
  assert.equal(
    getStreamHost("https://radio.example.com:8080/live"),
    "radio.example.com",
  );
});

test("handles invalid stream URLs", () => {
  assert.equal(getStreamHost("invalid"), "unknown");
});

test("identifies forbidden responses", () => {
  const result = getPlaybackEvidence("source-not-supported", [
    { status: 403, host: "radio.example.com" },
  ]);

  assert.equal(result.httpStatus, 403);
  assert.equal(result.failureCategory, "http-forbidden");
  assert.equal(result.failingHost, "radio.example.com");
});

test("identifies rate limited streams", () => {
  const result = getPlaybackEvidence("network-error", [
    { status: 429, host: "radio.example.com" },
  ]);

  assert.equal(result.failureCategory, "http-rate-limited");
});

test("identifies server failures", () => {
  const result = getPlaybackEvidence("network-error", [
    { status: 503, host: "radio.example.com" },
  ]);

  assert.equal(result.failureCategory, "http-server-error");
});

test("preserves failures without an HTTP response", () => {
  const result = getPlaybackEvidence("connection-timeout");

  assert.equal(result.httpStatus, null);
  assert.equal(result.failureCategory, "connection-timeout");
});

test("does not classify successful playback as failed", () => {
  const result = getPlaybackEvidence("success", [
    { status: 403, host: "radio.example.com" },
    { status: 200, host: "backup.example.com" },
  ]);

  assert.equal(result.failureCategory, null);
});
