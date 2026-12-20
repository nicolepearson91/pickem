import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { contestStandings } from "@/lib/scoring";
import { selectAll } from "@/lib/selectAll";
import { fullName, realNameOf, type RealName } from "@/lib/realname";
import LocalTime from "@/components/LocalTime";
import type { Contest, Game, Pick, Profile, Side, Tiebreaker } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Admin only: every player's picks for a pick em, including ones still hidden from other players
 * before kickoff. Reads with the server key because the database hides those picks from everyone.
 */
export default async function AllPicksPage({ searchParams }: { searchParams: Promise<{ contest?: string }> }) {
  const { supabase } = await requireAdmin();
  const { contest: wanted } = await searchParams;
  const { data: contestRows } = await supabase.from("contests").select("*").order("created_at", { ascending: false });
  const contests = (contestRows ?? []) as Contest[];
  const contest = contests.find((c) => String(c.id) === wanted) ?? contests.find((c) => c.status === "open") ?? contests[0];

  if (!contest) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-black">All picks</h1>
        <p className="card text-sm text-slate-400">No pick ems yet. Make one on the Admin page.</p>
      </div>
    );
  }

  const service = createAdminClient();
  const [{ data: gameRows }, { data: pickRows }, { data: tbRows }, { data: people }, { data: authList }] = await Promise.all([
    supabase.from("games").select("*").eq("contest_id", contest.id).order("kickoff").order("id"),
    selectAll<Pick>((from, to) => service.from("picks").select("user_id, game_id, contest_id, side").eq("contest_id", contest.id)
      .order("user_id").order("game_id").range(from, to)).then((data) => ({ data })),
    service.from("tiebreakers").select("user_id, contest_id, total_points").eq("contest_id", contest.id),
    supabase.from("profiles").select("id, display_name, is_admin, is_member"),
    service.auth.admin.listUsers({ perPage: 1000 }),
  ]);
  const games = (gameRows ?? []) as Game[];
  const picks = (pickRows ?? []) as Pick[];
  const tbs = (tbRows ?? []) as Tiebreaker[];
  const players = (people ?? []) as Profile[];
  const realBy = new Map<string, RealName | null>((authList?.users ?? []).map((u) => [u.id, realNameOf(u.user_metadata)]));

  const rows = contestStandings(players, games, picks, tbs, contest.tiebreaker_game_id);
  const pickMap = new Map(picks.map((p) => [`${p.user_id}:${p.game_id}`, p.side]));
  const inRows = new Set(rows.map((r) => r.user_id));
  const noPicks = players.filter((p) => (p.is_member || p.is_admin) && !inRows.has(p.id))
    .sort((a, b) => a.display_name.localeCompare(b.display_name));
  const tbGame = games.find((g) => g.id === contest.tiebreaker_game_id);
  const now = Date.now();
  const hiddenToOthers = (g: Game) => g.state === "pre" && new Date(g.kickoff).getTime() > now;
  const count = (g: Game, side: Side) => picks.filter((p) => p.game_id === g.id && p.side === side).length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-black">All picks</h1>
        <p className="text-sm text-slate-400">
          Only you can see this page. It shows every pick, even ones other players can&apos;t see until kickoff (marked 🔒).
        </p>
      </div>

      {contests.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {contests.slice(0, 12).map((c) => (
            <Link key={c.id} href={`/admin/picks?contest=${c.id}`}
              className={`rounded-full border px-3 py-1 text-sm font-semibold ${c.id === contest.id ? "border-emerald-400 bg-emerald-950 text-emerald-300" : "border-slate-700 text-slate-400 hover:text-white"}`}>
              {c.name}
            </Link>
          ))}
        </div>
      )}

      <p className="text-sm text-slate-300">
        <strong className="text-white">{contest.name}</strong> · {rows.length} {rows.length === 1 ? "player has" : "players have"} picked
        {noPicks.length > 0 && <> · {noPicks.length} haven&apos;t yet</>}
      </p>

      {games.length === 0 ? (
        <p className="card text-sm text-slate-400">This pick em has no games.</p>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="text-xs">
            <thead>
              <tr className="bg-slate-800">
                <th className="sticky left-0 z-10 bg-slate-800 px-3 py-2 text-left uppercase tracking-wide text-slate-400">Player</th>
                <th className="px-2 py-2 text-center uppercase tracking-wide text-slate-400">Right</th>
                {games.map((g) => (
                  <th key={g.id} className="min-w-16 px-2 py-2 text-center font-semibold">
                    <div>{g.away_abbr}</div>
                    <div className="text-slate-400">@{g.home_abbr}</div>
                    <div className={`mt-0.5 font-display text-sm ${g.state === "in" ? "text-red-500" : "text-slate-400"}`}>
                      {g.state === "pre" ? <LocalTime iso={g.kickoff} withDate={false} /> : `${g.away_score ?? 0}-${g.home_score ?? 0}`}
                    </div>
                    <div className="mt-0.5 font-normal text-slate-500">{count(g, "away")}–{count(g, "home")}</div>
                    {hiddenToOthers(g) && <div title="Players can't see these picks yet">🔒</div>}
                  </th>
                ))}
                {tbGame && <th className="px-2 py-2 text-center uppercase tracking-wide text-slate-400">Tiebreak</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.user_id} className="border-t border-slate-800">
                  <td className="sticky left-0 z-10 whitespace-nowrap bg-slate-900 px-3 py-2">
                    <div className="font-bold text-white">{r.display_name}</div>
                    <div className="text-slate-400">{fullName(realBy.get(r.user_id)) ?? <span className="text-amber-400">no real name yet</span>}</div>
                  </td>
                  <td className="px-2 py-2 text-center font-display text-base font-bold tabular-nums text-white">{r.correct}</td>
                  {games.map((g) => {
                    const side = pickMap.get(`${r.user_id}:${g.id}`);
                    const abbr = side === "home" ? g.home_abbr : side === "away" ? g.away_abbr : null;
                    const cls = !side ? "text-slate-600"
                      : g.state === "post" && g.winner ? (g.winner === side ? "bg-emerald-950 text-emerald-400" : "bg-red-950 text-red-400 line-through")
                      : "text-slate-200";
                    return <td key={g.id} className={`px-2 py-2 text-center font-bold ${cls}`}>{abbr ?? "–"}</td>;
                  })}
                  {tbGame && <td className="px-2 py-2 text-center font-bold text-slate-200">{r.tiebreak ?? "–"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-slate-800 px-3 py-2 text-xs text-slate-400">
            Under each game: how many picked the away team – home team. &ldquo;–&rdquo; means no pick for that game.
          </p>
        </div>
      )}

      {noPicks.length > 0 && (
        <section className="card space-y-2">
          <h2 className="text-lg font-bold">No picks yet</h2>
          <ul className="space-y-1 text-sm">
            {noPicks.map((p) => (
              <li key={p.id}>
                <span className="font-semibold text-white">{p.display_name}</span>
                <span className="text-slate-400"> · {fullName(realBy.get(p.id)) ?? "no real name yet"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
