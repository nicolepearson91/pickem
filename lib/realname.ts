/**
 * Players' real first and last names. Only the admin sees them (on Admin and All picks), so she knows
 * who to pay. They're kept on the sign-in account (user_metadata), which other players can't read,
 * so no database change is needed. The leaderboard keeps using the username they picked.
 */
export interface RealName { first: string; last: string }

type Meta = Record<string, unknown> | null | undefined;

export function cleanPart(raw: string) {
  return raw.normalize("NFKC").replace(/\s+/g, " ").trim();
}

/** Letters (any language), spaces, hyphens, apostrophes and periods, 1 to 40 characters. */
export function validPart(s: string) {
  return s.length >= 1 && s.length <= 40 && /^[\p{L}][\p{L}\p{M} .'’-]*$/u.test(s);
}

export function checkRealName(first: string, last: string): { ok: true; name: RealName } | { ok: false; error: string } {
  const f = cleanPart(first), l = cleanPart(last);
  if (!f || !l) return { ok: false, error: "Please enter your first and last name." };
  if (!validPart(f) || !validPart(l)) return { ok: false, error: "Use letters only for your first and last name (hyphens and apostrophes are fine)." };
  return { ok: true, name: { first: f, last: l } };
}

export function realNameOf(meta: Meta): RealName | null {
  const first = typeof meta?.real_first_name === "string" ? meta.real_first_name.trim() : "";
  const last = typeof meta?.real_last_name === "string" ? meta.real_last_name.trim() : "";
  return first && last ? { first, last } : null;
}

export function realNameMeta(n: RealName) {
  return { real_first_name: n.first, real_last_name: n.last };
}

export const fullName = (n: RealName | null | undefined) => (n ? `${n.first} ${n.last}` : null);

/** A best guess to prefill the form, from what Google or the old sign-up gave us. */
export function guessRealName(meta: Meta): RealName {
  const given = typeof meta?.given_name === "string" ? meta.given_name : "";
  const family = typeof meta?.family_name === "string" ? meta.family_name : "";
  if (given || family) return { first: given, last: family };
  const full = typeof meta?.full_name === "string" ? meta.full_name : typeof meta?.name === "string" ? meta.name : "";
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return { first: parts.slice(0, -1).join(" "), last: parts[parts.length - 1] };
  return { first: "", last: "" };
}
