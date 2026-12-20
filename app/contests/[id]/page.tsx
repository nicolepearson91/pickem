import { notFound } from "next/navigation";
import { requireMember } from "@/lib/auth";
import ContestView from "@/components/ContestView";
import { createAdminClient } from "@/lib/supabase/admin";
import { fullName, realNameOf } from "@/lib/realname";
import { withPayoutMeta } from "@/lib/payoutChoice";
import { selectAll } from "@/lib/selectAll";
import type { AppSettings, Contest, Game, Payment, Payout, PayoutInfo, Pick, Profile, Tiebreaker } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cid = Number(id);
  if (!Number.isFinite(cid)) notFound();
  const { supabase, user, profile } = await requireMember();

  const [contest, games, picks, tbs, pays, people, settings, players, payouts, payoutInfo] = await Promise.all([
    supabase.from("contests").select("*").eq("id", cid).maybeSingle<Contest>(),
    supabase.from("games").select("*").eq("contest_id", cid).order("kickoff").order("id"),
    selectAll<Pick>((from, to) => supabase.from("picks").select("user_id, game_id, contest_id, side").eq("contest_id", cid)
      .order("user_id").order("game_id").range(from, to)).then((data) => ({ data })),
    supabase.from("tiebreakers").select("*").eq("contest_id", cid),
    supabase.from("payments").select("*").eq("contest_id", cid),
    supabase.from("profiles").select("id, display_name, is_admin, is_member"),
    supabase.from("app_settings").select("venmo_handle, cashapp_tag, apple_cash_contact").eq("id", 1).maybeSingle<AppSettings>(),
    supabase.rpc("contest_players", { cid }),
    // These two tables come from the payouts SQL; if it hasn't been run yet they just come back empty.
    supabase.from("payouts").select("*").eq("contest_id", cid),
    supabase.from("payout_info").select("*"),
  ]);
  if (!contest.data) notFound();
  // Real names are for the admin only (shown on the winnings list for paying out).
  let realNames: Record<string, string> = {};
  // How winners want to be paid: their choice is in their sign-in record. The admin sees everyone's; a player only their own.
  const savedBy = new Map(((payoutInfo.data ?? []) as PayoutInfo[]).map((i) => [i.user_id, i]));
  let payoutChoices: PayoutInfo[] = [withPayoutMeta(user.id, savedBy.get(user.id), user.user_metadata)];
  if (profile.is_admin) {
    const { data: authList } = await createAdminClient().auth.admin.listUsers({ perPage: 1000 });
    const users = authList?.users ?? [];
    realNames = Object.fromEntries(users
      .map((u) => [u.id, fullName(realNameOf(u.user_metadata))] as const).filter((e): e is [string, string] => !!e[1]));
    payoutChoices = users.map((u) => withPayoutMeta(u.id, savedBy.get(u.id), u.user_metadata));
  }

  return (
    <ContestView
      me={profile}
      userId={user.id}
      contest={contest.data}
      games={(games.data ?? []) as Game[]}
      picks={(picks.data ?? []) as Pick[]}
      tiebreakers={(tbs.data ?? []) as Tiebreaker[]}
      payments={(pays.data ?? []) as Payment[]}
      people={(people.data ?? []) as Profile[]}
      playerIds={(players.data ?? []) as string[]}
      payouts={(payouts.data ?? []) as Payout[]}
      payoutInfo={payoutChoices}
      realNames={realNames}
      settings={settings.data ?? { venmo_handle: null, cashapp_tag: null, apple_cash_contact: null }}
    />
  );
}
