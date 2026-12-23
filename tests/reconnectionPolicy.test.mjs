import test from "node:test";
import assert from "node:assert/strict";

import {
  getReconnectDelay,
  getRecoveryRound,
  prioritizeLastWorkingAttempt,
} from "../src/services/reconnectionPolicy.ts";

test("returns the first reconnect delay", () => {
  assert.equal(getReconnectDelay(0), 1000);
});

test("increases the second reconnect delay", () => {
  assert.equal(getReconnectDelay(1), 3000);
});

test("stops after two reconnect rounds", () => {
  assert.equal(getReconnectDelay(2), null);
  assert.equal(getReconnectDelay(3), null);
});

test("rejects invalid recovery rounds", () => {
  assert.equal(getReconnectDelay(-1), null);
  assert.equal(getReconnectDelay(0.5), null);
});

test("does not reset retries after brief playback", () => {
  assert.equal(getRecoveryRound(1, 5000), 1);
  assert.equal(getRecoveryRound(2, 29999), 2);
});

test("resets retries after sustained playback", () => {
  assert.equal(getRecoveryRound(2, 30000), 0);
  assert.equal(getRecoveryRound(1, 60000), 0);
});

test("prioritizes the last working stream", () => {
  assert.deepEqual(
    prioritizeLastWorkingAttempt(["primary", "secondary", "alternate"], 1),
    ["secondary", "primary", "alternate"],
  );
});

test("does not mutate the original attempt list", () => {
  const attempts = ["primary", "secondary"];

  prioritizeLastWorkingAttempt(attempts, 1);

  assert.deepEqual(attempts, ["primary", "secondary"]);
});
