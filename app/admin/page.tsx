import Link from "next/link";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { newInviteCode, removePayment, saveSettings, setMember, setPlayersCanInvite, verifyPayment } from "./actions";
import InviteFriendsButton from "@/components/InviteFriendsButton";
import PushToggle from "@/components/PushToggle";
import { inviteLink } from "@/lib/invite";
import { METHOD_LABEL, money, payTime } from "@/lib/payments";
import CopyButton from "@/components/CopyButton";
import ResetLinkButton from "@/components/ResetLinkButton";
import ResetPinButton from "@/components/ResetPinButton";
import PlayerTools from "@/components/PlayerTools";
import { looksAlike } from "@/lib/similar";
import { fullName, realNameOf } from "@/lib/realname";
import { createAdminClient } from "@/lib/supabase/admin";
import PayHandlesEditor from "@/components/PayHandlesEditor";
import { combineHandles, handleLabels, matchesSearch, payHandlesOf, type KnownHandles } from "@/lib/payHandles";
import { withPayoutMeta } from "@/lib/payoutChoice";
import type { PayoutInfo } from "@/lib/types";
import type { AppSettings, Contest, Payment, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ find?: string }> }) {
  const { supabase, user } = await requireAdmin();
  const find = String((await searchParams).find ?? "").trim().slice(0, 60);
  const [{ data: settings }, { data: invite }, { data: contests }, { data: people }, { data: pays }] = await Promise.all([
    supabase.from("app_settings").select("*").eq("id", 1).single<AppSettings>(),
    supabase.from("invite").select("code").eq("id", 1).single<{ code: string }>(),
    supabase.from("contests").select("*").order("created_at", { ascending: false }),
    supabase.from("profiles").select("id, display_name, is_admin, is_member, created_at").order("display_name"),
    supabase.from("payments").select("*"),
  ]);
  const allPays = (pays ?? []) as Payment[];
  const contestBy = new Map(((contests ?? []) as Contest[]).map((c) => [c.id, c]));
  const nameBy = new Map(((people ?? []) as Profile[]).map((p) => [p.id, p.display_name]));
  const waiting = allPays.filter((p) => p.status === "pending" && contestBy.has(p.contest_id))
    .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at));
  const pendingBy = new Map<number, number>();
  waiting.forEach((p) => pendingBy.set(p.contest_id, (pendingBy.get(p.contest_id) ?? 0) + 1));
  // Which players sign in with a name and PIN (only the server can read this list).
  const service = createAdminClient();
  const [{ data: pinRows }, { data: pickRows }, { data: authList }, { data: payoutRows }] = await Promise.all([
    service.from("pin_logins").select("user_id, name_key"),
    // Picks stay hidden from everyone until kickoff, so count them with the server key.
    service.from("picks").select("user_id"),
    service.auth.admin.listUsers({ perPage: 1000 }),
    // The Venmo / Cash App players saved for getting paid (missing until that SQL is run, which is fine).
    service.from("payout_info").select("*"),
  ]);
  const pinName = new Map((pinRows ?? []).map((r) => [r.user_id as string, r.name_key as string]));
  const pickCount = new Map<string, number>();
  (pickRows ?? []).forEach((r) => pickCount.set(r.user_id, (pickCount.get(r.user_id) ?? 0) + 1));
  const payCount = new Map<string, number>();
  allPays.forEach((p) => payCount.set(p.user_id, (payCount.get(p.user_id) ?? 0) + 1));
  const players = (people ?? []) as (Profile & { created_at: string })[];
  // A name + PIN sign-up that broke halfway: it has a name but no way to sign in.
  const unfinished = new Set((authList?.users ?? [])
    .filter((u) => u.email?.endsWith("@players.pickem.invalid") && !pinName.has(u.id)).map((u) => u.id));
  const realBy = new Map((authList?.users ?? []).map((u) => [u.id, fullName(realNameOf(u.user_metadata))]));
  // The names each player pays from: what Nicole typed in, plus what they saved for getting paid.
  const savedBy = new Map(((payoutRows ?? []) as PayoutInfo[]).map((r) => [r.user_id, r]));
  const adminHandlesBy = new Map((authList?.users ?? []).map((u) => [u.id, payHandlesOf(u.app_metadata)]));
  const knownBy = new Map<string, KnownHandles>((authList?.users ?? []).map((u) =>
    [u.id, combineHandles(adminHandlesBy.get(u.id)!, withPayoutMeta(u.id, savedBy.get(u.id), u.user_metadata))]));
  const labelsOf = (id: string) => { const k = knownBy.get(id); return k ? handleLabels(k) : []; };
  const found = find ? players.filter((p) => !p.is_admin && matchesSearch(find, knownBy.get(p.id) ?? combineHandles(payHandlesOf(null)), [p.display_name, realBy.get(p.id)])) : [];
  const login = (id: string) => (pinName.has(id) ? "name + PIN" : unfinished.has(id) ? "unfinished sign-up, can't sign in" : "email");
  // Accounts whose names look like someone else's, probably the same person who joined twice.
  const alikeOf = new Map(players.map((p) => [p.id, players.filter((o) => o.id !== p.id && looksAlike(o.display_name, p.display_name))]));
  const dupeCount = players.filter((p) => (alikeOf.get(p.id) ?? []).length > 0).length;
  const joined = (d: string) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" });
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const shared = await inviteLink(true);
  // Notifications need the push setup SQL; until it's run this lookup errors.
  const { error: pushErr } = await service.from("push_subscriptions").select("endpoint").limit(1);
  const link = shared.link ?? `${origin}/join?code=${invite?.code ?? ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Admin</h1>
        <Link href="/admin/new" className="btn-primary">+ New pick em</Link>
      </div>

      <section className={`card space-y-3 ${waiting.length ? "border-amber-400" : ""}`}>
        <h2 className="text-lg font-bold">Payments to confirm{waiting.length > 0 && <span className="ml-2 rounded-full bg-amber-400 px-2 py-0.5 text-sm text-slate-900">{waiting.length}</span>}</h2>
        {waiting.length === 0 ? (
          <p className="text-sm text-slate-500">
            Nothing waiting. When a player taps &quot;I paid&quot;, it shows up here for you to confirm. To mark someone who paid
            you in person, tap <strong>Payments</strong> next to the pick em below.
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-500">Check Venmo, Cash App, Apple Cash, or your cash first. The app can&apos;t see whether money arrived.</p>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {waiting.map((p) => {
                const c = contestBy.get(p.contest_id)!;
                return (
                  <li key={`${p.contest_id}:${p.user_id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <span>
                      <span className="font-semibold">{nameBy.get(p.user_id) ?? "Someone"}</span>
                      {realBy.get(p.user_id) && <span className="text-slate-300"> ({realBy.get(p.user_id)})</span>}
                      <span className="text-slate-400"> says they sent {money(Number(c.entry_fee))} by {METHOD_LABEL[p.method]} · {c.name}</span>
                      <span className="block text-xs text-slate-500">Tapped &quot;I paid&quot; {payTime(p.submitted_at)}</span>
                      {labelsOf(p.user_id).length > 0 && <span className="block text-xs text-sky-300">Pays from {labelsOf(p.user_id).join(" · ")}</span>}
                    </span>
                    <span className="flex gap-2">
                      <form action={verifyPayment.bind(null, p.contest_id, p.user_id, true)}><button className="btn-primary">Confirm received</button></form>
                      <form action={removePayment.bind(null, p.contest_id, p.user_id)}><button className="btn-danger">Not received</button></form>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section id="who-paid" className="card space-y-3">
        <h2 className="text-lg font-bold">Who sent this?</h2>
        <p className="text-sm text-slate-500">
          Got money from a name you don&apos;t recognize? Type the Venmo name, $cashtag, or phone number to find the player.
        </p>
        <form method="get" action="/admin#who-paid" className="flex flex-wrap gap-2">
          <input name="find" className="input min-w-0 flex-1" placeholder="$smash228" defaultValue={find} aria-label="Venmo, Cash App, phone, or name" />
          <button className="btn-primary">Find</button>
          {find && <Link href="/admin#who-paid" className="btn-ghost">Clear</Link>}
        </form>
        {find && (found.length === 0 ? (
          <p className="text-sm text-amber-300">
            No player has &ldquo;{find}&rdquo; saved yet. Once you know who it is, tap <strong>Add payment names</strong> next to them under Players below.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {found.map((p) => (
              <li key={p.id} className="py-2">
                <a href={`#player-${p.id}`} className="font-semibold underline">{p.display_name}</a>
                {realBy.get(p.id) && <span className="text-slate-300"> ({realBy.get(p.id)})</span>}
                {labelsOf(p.id).length > 0 && <span className="block text-xs text-sky-300">{labelsOf(p.id).join(" · ")}</span>}
              </li>
            ))}
          </ul>
        ))}
      </section>

      <section className="card space-y-2">
        <h2 className="text-lg font-bold">Payment alerts</h2>
        <p className="text-sm text-slate-500">Get a notification on your phone whenever a player taps &quot;I paid&quot;. Turn it on separately on each phone or computer.</p>
        <PushToggle ready={!pushErr} />
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Invite players</h2>
        <p className="text-sm text-slate-500">Send this link to people you want in the pool. They create an account and they&apos;re in.</p>
        <div className="flex flex-wrap items-center gap-2">
          <code className="min-w-0 flex-1 truncate rounded bg-slate-100 px-2 py-1.5 font-mono text-sm dark:bg-slate-800">{link}</code>
          <CopyButton text={link} />
          <InviteFriendsButton link={link} className="btn-primary" />
          <form action={newInviteCode}><button className="btn-ghost">New code</button></form>
        </div>
        <form action={setPlayersCanInvite.bind(null, !shared.playersCanInvite)} className="flex flex-wrap items-center gap-3 text-sm">
          <span className={shared.playersCanInvite ? "text-emerald-400" : "text-slate-400"}>
            {shared.playersCanInvite ? "✓ Players can share this link with friends (Invite friends button on their home page)" : "Only you can share this link right now"}
          </span>
          <button className="btn-ghost" disabled={!shared.settingReady}>{shared.playersCanInvite ? "Turn off" : "Turn on"}</button>
          {!shared.settingReady && <span className="text-xs text-slate-500">Run the invite sharing SQL in Supabase to be able to turn this off.</span>}
        </form>
        <p className="text-xs text-slate-500">Making a new code stops the old link from working. People already in stay in.</p>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Pick ems</h2>
        {(contests ?? []).length === 0 && <p className="text-sm text-slate-500">None yet.</p>}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {((contests ?? []) as Contest[]).map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <span className="font-semibold">{c.name}</span>{" "}
                <span className="text-sm text-slate-500">· {c.league.toUpperCase()} week {c.week} · {Number(c.entry_fee) > 0 ? `${money(Number(c.entry_fee))} entry` : "free"} · {c.status}</span>
              </span>
              <span className="flex gap-2">
                <Link className="btn-ghost" href={`/contests/${c.id}`}>View</Link>
                {Number(c.entry_fee) > 0 && (
                  <Link className="btn-primary" href={`/admin/contests/${c.id}`}>
                    Payments{pendingBy.get(c.id) ? ` (${pendingBy.get(c.id)} to confirm)` : ""}
                  </Link>
                )}
                <Link className="btn-ghost" href={`/admin/contests/${c.id}`}>Settings &amp; delete</Link>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Where players send money</h2>
        <p className="text-sm text-slate-500">Leave any of these blank to hide that option. Cash is always offered.</p>
        <form action={saveSettings} className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="venmo">Venmo username</label>
            <input id="venmo" name="venmo_handle" className="input" placeholder="@your-name" defaultValue={settings?.venmo_handle ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="cashapp">Cash App $cashtag</label>
            <input id="cashapp" name="cashapp_tag" className="input" placeholder="$YourTag" defaultValue={settings?.cashapp_tag ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="apple">Apple Cash phone or email</label>
            <input id="apple" name="apple_cash_contact" className="input" placeholder="(555) 555-1234" defaultValue={settings?.apple_cash_contact ?? ""} />
          </div>
          <div className="sm:col-span-3"><button className="btn-primary">Save</button></div>
        </form>
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Players</h2>
        {dupeCount > 0 && (
          <p className="rounded-lg bg-amber-950/50 p-3 text-sm text-amber-200">
            Some names look alike, marked &ldquo;possible duplicate&rdquo; below. If it&apos;s the same person, tap <strong>Rename, merge or delete</strong> on
            the extra account and merge it into the one they use. Their picks and payments move over.
          </p>
        )}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {players.map((p) => (
            <li key={p.id} id={`player-${p.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-semibold">
                {p.display_name}
                {!p.is_admin && (realBy.get(p.id)
                  ? <span className="ml-2 font-normal text-slate-300">({realBy.get(p.id)})</span>
                  : <span className="ml-2 text-xs font-normal text-amber-400">no real name yet</span>)}
                {p.is_admin && <span className="ml-2 text-xs text-emerald-600">admin</span>}
                {!p.is_member && !p.is_admin && <span className="ml-2 text-xs text-amber-600">not in the pool</span>}
                <span className="ml-2 text-xs font-normal text-slate-400">
                  {login(p.id)} · joined {joined(p.created_at)} · {pickCount.get(p.id) ?? 0} picks · {payCount.get(p.id) ?? 0} payments
                </span>
                {(alikeOf.get(p.id) ?? []).length > 0 && (
                  <span className="ml-2 rounded bg-amber-400/20 px-1.5 py-0.5 text-xs font-semibold text-amber-300">
                    possible duplicate of {alikeOf.get(p.id)!.map((o) => o.display_name).join(", ")}
                  </span>
                )}
                {!p.is_admin && labelsOf(p.id).length > 0 && (
                  <span className="block text-xs font-normal text-sky-300">Pays from {labelsOf(p.id).join(" · ")}</span>
                )}
              </span>
              {p.id !== user.id && (
                <span className="flex flex-wrap items-center justify-end gap-2">
                  {pinName.has(p.id)
                    ? <ResetPinButton userId={p.id} name={p.display_name} />
                    : <ResetLinkButton userId={p.id} name={p.display_name} />}
                  <form action={setMember.bind(null, p.id, !p.is_member)}>
                    <button className="btn-ghost">{p.is_member ? "Remove from pool" : "Let in"}</button>
                  </form>
                  {!p.is_admin && (
                    <PayHandlesEditor id={p.id} name={p.display_name} handles={adminHandlesBy.get(p.id) ?? payHandlesOf(null)} />
                  )}
                  {!p.is_admin && (
                    <PlayerTools id={p.id} name={p.display_name} picks={pickCount.get(p.id) ?? 0} payments={payCount.get(p.id) ?? 0}
                      suggest={(alikeOf.get(p.id) ?? []).sort((a, b) => (pickCount.get(b.id) ?? 0) - (pickCount.get(a.id) ?? 0))[0]?.id}
                      others={players.filter((o) => o.id !== p.id).map((o) => ({
                        id: o.id, name: o.display_name, label: `${o.display_name} (${login(o.id)}, ${pickCount.get(o.id) ?? 0} picks)`,
                      }))} />
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
