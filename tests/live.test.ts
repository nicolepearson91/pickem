import { test } from "node:test";
import assert from "node:assert/strict";
import { needsScores } from "../lib/live.ts";

const kickoff = "2027-01-01T01:15:00Z";
const at = (iso: string) => new Date(iso).getTime();

test("a page opened before kickoff starts needing scores as the clock passes", () => {
  const games = [{ state: "pre" as const, kickoff }];
  assert.equal(needsScores(games, at("2027-01-01T00:00:00Z")), false);
  assert.equal(needsScores(games, at("2027-01-01T01:11:00Z")), true);
  assert.equal(needsScores(games, at("2027-01-01T03:00:00Z")), true);
});

test("live games need scores, finished ones don't", () => {
  assert.equal(needsScores([{ state: "in", kickoff }], at("2027-01-01T04:00:00Z")), true);
  assert.equal(needsScores([{ state: "post", kickoff }], at("2027-01-01T04:00:00Z")), false);
  assert.equal(needsScores([]), false);
});
