import { test } from "node:test";
import assert from "node:assert/strict";
import { checkRealName, guessRealName, realNameOf } from "../lib/realname.ts";

test("accepts normal names and tidies spaces", () => {
  const r = checkRealName("  Mary  Ann ", "O'Brien-Smith");
  assert.deepEqual(r, { ok: true, name: { first: "Mary Ann", last: "O'Brien-Smith" } });
  assert.equal(checkRealName("José", "Núñez").ok, true);
});

test("needs both names, letters only", () => {
  assert.equal(checkRealName("Mike", "").ok, false);
  assert.equal(checkRealName("", "Smith").ok, false);
  assert.equal(checkRealName("Mike1", "Smith").ok, false);
  assert.equal(checkRealName("<b>", "Smith").ok, false);
});

test("reads saved names and ignores half-saved ones", () => {
  assert.deepEqual(realNameOf({ real_first_name: "Ann", real_last_name: "Lee" }), { first: "Ann", last: "Lee" });
  assert.equal(realNameOf({ real_first_name: "Ann" }), null);
  assert.equal(realNameOf(undefined), null);
});

test("guesses from Google profile", () => {
  assert.deepEqual(guessRealName({ full_name: "Ann Marie Lee" }), { first: "Ann Marie", last: "Lee" });
  assert.deepEqual(guessRealName({ given_name: "Ann", family_name: "Lee" }), { first: "Ann", last: "Lee" });
  assert.deepEqual(guessRealName({ display_name: "Big Mike" }), { first: "", last: "" });
});
