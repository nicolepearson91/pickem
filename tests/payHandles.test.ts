import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanPayHandles, combineHandles, handleLabels, hasHandles, matchesSearch, payHandlesOf } from "../lib/payHandles.ts";

test("cleans what the admin types", () => {
  const f: Record<string, string> = { venmo: " @Nazem-D ", cashapp: "$smash228", applecash: " (555) 555-1234 ", note: "  pays  from wife's Venmo " };
  assert.deepEqual(cleanPayHandles((k) => f[k]), { venmo: "Nazem-D", cashapp: "smash228", applecash: "(555) 555-1234", note: "pays from wife's Venmo" });
  assert.equal(hasHandles(cleanPayHandles(() => "")), false);
});

test("reads saved handles and ignores junk", () => {
  assert.deepEqual(payHandlesOf({ pay_handles: { cashapp: "$smash228" } }), { venmo: null, cashapp: "smash228", applecash: null, note: null });
  assert.equal(hasHandles(payHandlesOf(undefined)), false);
  assert.equal(hasHandles(payHandlesOf({ pay_handles: "x" })), false);
});

test("combines admin and player handles without repeats", () => {
  const admin = payHandlesOf({ pay_handles: { cashapp: "smash228", applecash: "555-555-1234" } });
  const h = combineHandles(admin, { cashapp_tag: "Smash228", venmo_handle: "nazem", applecash_contact: "(555) 555-1234" });
  assert.deepEqual(h.cashapp, ["smash228"]);
  assert.deepEqual(h.venmo, ["nazem"]);
  assert.deepEqual(h.applecash, ["555-555-1234"]);
  assert.deepEqual(handleLabels(h), ["Venmo @nazem", "Cash App $smash228", "Apple Pay 555-555-1234"]);
});

test("search finds a player by cashtag, name, or phone", () => {
  const h = combineHandles(payHandlesOf({ pay_handles: { cashapp: "smash228", applecash: "(555) 555-1234" } }), null);
  const names = ["Nizzy64", "Nazem Dahab"];
  assert.equal(matchesSearch("$smash228", h, names), true);
  assert.equal(matchesSearch("SMASH", h, names), true);
  assert.equal(matchesSearch("nazem", h, names), true);
  assert.equal(matchesSearch("5551234", h, names), true);
  assert.equal(matchesSearch("tom", h, names), false);
  assert.equal(matchesSearch("  $ ", h, names), false);
});
