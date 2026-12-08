import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePayoutForm, payoutChoice } from "../lib/payoutChoice.ts";

const form = (o: Record<string, string>) => (k: string) => o[k];
const info = (o: object) => ({ user_id: "u", venmo_handle: null, cashapp_tag: null, ...o });

test("form strips @ and $ and keeps the chosen way", () => {
  const r = parsePayoutForm(form({ method: "venmo", venmo: " @sam-j ", cashapp: "$Sam" }));
  assert.deepEqual(r, { ok: true, value: { preferred_method: "venmo", venmo_handle: "sam-j", cashapp_tag: "Sam", applecash_contact: null } });
});
test("form needs the handle for the chosen way", () => {
  assert.equal(parsePayoutForm(form({ method: "cashapp", venmo: "sam" })).ok, false);
  assert.equal(parsePayoutForm(form({ method: "applecash" })).ok, false);
  assert.equal(parsePayoutForm(form({ method: "cash" })).ok, true);
});
test("unknown method is ignored", () => {
  const r = parsePayoutForm(form({ method: "bitcoin" }));
  assert.ok(r.ok && r.value.preferred_method === null);
});
test("choice uses the player's pick", () => {
  assert.deepEqual(payoutChoice(info({ preferred_method: "applecash", applecash_contact: "555-1234", venmo_handle: "x" })),
    { method: "applecash", detail: "555-1234", chosen: true });
  assert.deepEqual(payoutChoice(info({ preferred_method: "cash", venmo_handle: "x" })), { method: "cash", detail: null, chosen: true });
});
test("choice falls back to what was saved before the SQL", () => {
  assert.deepEqual(payoutChoice(info({ cashapp_tag: "Sam" })), { method: "cashapp", detail: "$Sam", chosen: false });
  assert.equal(payoutChoice(info({})), null);
  assert.equal(payoutChoice(undefined), null);
});
