import type { PayMethod } from "./types.ts";

export const METHOD_LABEL: Record<PayMethod, string> = {
  venmo: "Venmo",
  cashapp: "Cash App",
  applecash: "Apple Cash",
  cash: "Cash",
};

const clean = (s: string) => s.trim().replace(/^[@$]/, "");

/** Opens Venmo with the amount and note filled in. The player still taps Pay inside Venmo. */
export function venmoLink(handle: string, amount: number, note: string) {
  const p = new URLSearchParams({ txn: "pay", amount: amount.toFixed(2), note });
  return `https://venmo.com/${encodeURIComponent(clean(handle))}?${p}`;
}

/** Opens Cash App to the cashtag with the amount filled in. */
export function cashAppLink(tag: string, amount: number) {
  return "https://cash.app/$" + encodeURIComponent(clean(tag)) + "/" + amount.toFixed(2);
}

export function money(n: number) {
  return Number(n).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** The pot: money the admin has confirmed, plus money players say they sent but isn't confirmed yet. */
export function potTotals(payments: { status: string }[], fee: number) {
  const paid = payments.filter((p) => p.status === "verified").length;
  const pending = payments.filter((p) => p.status !== "verified").length;
  return { paid, pending, pot: paid * Number(fee), pendingAmount: pending * Number(fee) };
}

/** A payment time the way Nicole reads it, e.g. "Dec 14, 7:42 PM" (Central time). */
export function payTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago",
  });
}

/** True when the player tapped "I paid" themselves, not when the admin marked them paid in person. */
export function playerTapped(p: { submitted_at: string; verified_at: string | null }) {
  if (!p.verified_at) return true;
  return Math.abs(Date.parse(p.verified_at) - Date.parse(p.submitted_at)) > 5000;
}
