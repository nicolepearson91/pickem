import type { PayMethod, PayoutInfo } from "./types.ts";

export const PAYOUT_METHODS: PayMethod[] = ["venmo", "cashapp", "applecash", "cash"];

const strip = (s: unknown) => String(s ?? "").trim().replace(/^[@$]/, "").slice(0, 40) || null;

export type PayoutForm = {
  preferred_method: PayMethod | null;
  venmo_handle: string | null;
  cashapp_tag: string | null;
  applecash_contact: string | null;
};

/** Cleans what a player typed on the Account page, and checks the chosen way has what Nicole needs. */
export function parsePayoutForm(get: (k: string) => unknown): { ok: true; value: PayoutForm } | { ok: false; error: string } {
  const m = String(get("method") ?? "");
  const preferred_method = (PAYOUT_METHODS as string[]).includes(m) ? (m as PayMethod) : null;
  const venmo_handle = strip(get("venmo"));
  const cashapp_tag = strip(get("cashapp"));
  const applecash_contact = String(get("applecash") ?? "").trim().slice(0, 60) || null;
  if (preferred_method === "venmo" && !venmo_handle) return { ok: false, error: "Add your Venmo username so you can be paid there." };
  if (preferred_method === "cashapp" && !cashapp_tag) return { ok: false, error: "Add your Cash App $cashtag so you can be paid there." };
  if (preferred_method === "applecash" && !applecash_contact) return { ok: false, error: "Add the phone number or email you use for Apple Pay." };
  return { ok: true, value: { preferred_method, venmo_handle, cashapp_tag, applecash_contact } };
}

/**
 * How a winner wants to be paid, for the admin. Uses their choice when they made one;
 * otherwise guesses from what they saved (Venmo first, then Cash App). Null when nothing is saved.
 */
export function payoutChoice(info: PayoutInfo | undefined): { method: PayMethod; detail: string | null; chosen: boolean } | null {
  if (!info) return null;
  const detailFor = (m: PayMethod) =>
    m === "venmo" ? (info.venmo_handle ? "@" + info.venmo_handle : null)
    : m === "cashapp" ? (info.cashapp_tag ? "$" + info.cashapp_tag : null)
    : m === "applecash" ? info.applecash_contact ?? null
    : null;
  const m = info.preferred_method;
  if (m && PAYOUT_METHODS.includes(m)) return { method: m, detail: detailFor(m), chosen: true };
  if (info.venmo_handle) return { method: "venmo", detail: detailFor("venmo"), chosen: false };
  if (info.cashapp_tag) return { method: "cashapp", detail: detailFor("cashapp"), chosen: false };
  return null;
}

/**
 * The chosen way and the Apple Pay contact live in the player's sign-in record (user_metadata),
 * so no database change is needed. Only the player and the admin (server-side) can read it.
 */
export function payoutMeta(v: Pick<PayoutForm, "preferred_method" | "applecash_contact">) {
  return { payout_method: v.preferred_method, payout_applecash: v.applecash_contact };
}

/** Adds the choice from a player's user_metadata to their saved Venmo / Cash App. */
export function withPayoutMeta(userId: string, info: PayoutInfo | undefined | null, meta: Record<string, unknown> | undefined): PayoutInfo {
  const m = String(meta?.payout_method ?? "");
  const contact = meta?.payout_applecash;
  return {
    user_id: userId,
    venmo_handle: info?.venmo_handle ?? null,
    cashapp_tag: info?.cashapp_tag ?? null,
    preferred_method: (PAYOUT_METHODS as string[]).includes(m) ? (m as PayMethod) : null,
    applecash_contact: typeof contact === "string" && contact ? contact : null,
  };
}
