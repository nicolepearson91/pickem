/**
 * The names players pay from (their Venmo, Cash App, Apple Pay, or a note like "pays from his wife's Venmo"),
 * so the admin can tell who a payment came from. The admin types these in herself.
 *
 * They're kept on the player's sign-in account in app_metadata, which only the server can change
 * and other players can't read, so no database change is needed.
 */
export interface PayHandles {
  venmo: string | null;
  cashapp: string | null;
  applecash: string | null;
  note: string | null;
}

type Meta = Record<string, unknown> | null | undefined;

const EMPTY: PayHandles = { venmo: null, cashapp: null, applecash: null, note: null };

const text = (s: unknown, max: number) => String(s ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, max) || null;
/** Venmo and Cash App names without the leading @ or $, which we add back when showing them. */
const tag = (s: unknown) => text(String(s ?? "").trim().replace(/^[@$]+/, ""), 40);

export function cleanPayHandles(get: (k: string) => unknown): PayHandles {
  return { venmo: tag(get("venmo")), cashapp: tag(get("cashapp")), applecash: text(get("applecash"), 60), note: text(get("note"), 80) };
}

export function payHandlesOf(appMeta: Meta): PayHandles {
  const h = appMeta?.pay_handles as Record<string, unknown> | undefined;
  if (!h || typeof h !== "object") return { ...EMPTY };
  return { venmo: tag(h.venmo), cashapp: tag(h.cashapp), applecash: text(h.applecash, 60), note: text(h.note, 80) };
}

export const hasHandles = (h: PayHandles) => Boolean(h.venmo || h.cashapp || h.applecash || h.note);

/**
 * Everything known about how a player pays: what the admin typed in, plus the Venmo / Cash App /
 * Apple Pay the player saved for getting paid (usually the same account they pay from).
 */
export function combineHandles(admin: PayHandles, own?: { venmo_handle?: string | null; cashapp_tag?: string | null; applecash_contact?: string | null } | null) {
  const list = (a: string | null, b: string | null | undefined) => {
    const out: string[] = [];
    for (const v of [a, tag(b)]) if (v && !out.some((o) => o.toLowerCase() === v.toLowerCase())) out.push(v);
    return out;
  };
  const apple: string[] = [];
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase() || (digits(a).length >= 7 && digits(a) === digits(b));
  for (const v of [admin.applecash, text(own?.applecash_contact, 60)]) if (v && !apple.some((o) => same(o, v))) apple.push(v);
  return {
    venmo: list(admin.venmo, own?.venmo_handle),
    cashapp: list(admin.cashapp, own?.cashapp_tag),
    applecash: apple,
    note: admin.note,
  };
}

export type KnownHandles = ReturnType<typeof combineHandles>;

/** Short labels like "Cash App $smash228" for showing next to a player's name. */
export function handleLabels(h: KnownHandles): string[] {
  return [
    ...h.venmo.map((v) => `Venmo @${v}`),
    ...h.cashapp.map((v) => `Cash App $${v}`),
    ...h.applecash.map((v) => `Apple Pay ${v}`),
    ...(h.note ? [h.note] : []),
  ];
}

const digits = (s: string) => s.replace(/\D/g, "");
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Does what the admin typed (e.g. "$smash228", "smash", "555-1234") match this player?
 * Checks their pay names, username and real name.
 */
export function matchesSearch(query: string, h: KnownHandles, names: (string | null | undefined)[]): boolean {
  const q = squash(query);
  if (!q) return false;
  const words = [...h.venmo, ...h.cashapp, ...h.applecash, h.note ?? "", ...names.map((n) => n ?? "")];
  if (words.some((w) => squash(w).includes(q))) return true;
  const qd = digits(query);
  return qd.length >= 4 && h.applecash.some((a) => digits(a).includes(qd));
}
