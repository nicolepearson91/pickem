"use server";

import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

type Result = { ok: true } | { ok: false; error: string };

const started = (g: { state: string; kickoff: string }) =>
  g.state !== "pre" || new Date(g.kickoff).getTime() <= Date.now();

/**
 * Saves the signed-in player's tiebreaker. Runs on the server and checks the lock here, so it works
 * whether or not the tiebreaker-lock SQL has been run in Supabase. The tiebreaker locks at its own
 * game's kickoff, unless the pick em locks everything at the first kickoff.
 */
export async function saveTiebreaker(contestId: number, total: number): Promise<Result> {
  const { user, profile } = await getViewer();
  if (!user) return { ok: false, error: "Please sign in again." };
  if (!profile?.is_member && !profile?.is_admin) return { ok: false, error: "Join the pool first." };
  if (!Number.isInteger(total) || total < 0 || total > 999) return { ok: false, error: "Enter a whole number." };

  const db = createAdminClient();
  const { data: contest } = await db.from("contests")
    .select("id, lock_at_first_kickoff, tiebreaker_game_id").eq("id", contestId).maybeSingle();
  if (!contest || !contest.tiebreaker_game_id) return { ok: false, error: "This pick em has no tiebreaker." };
  const { data: games } = await db.from("games").select("id, state, kickoff").eq("contest_id", contestId);
  const tbGame = (games ?? []).find((g) => g.id === contest.tiebreaker_game_id);
  const locked = contest.lock_at_first_kickoff || !tbGame ? (games ?? []).some(started) : started(tbGame);
  if (locked) return { ok: false, error: "The tiebreaker is locked." };

  const { error } = await db.from("tiebreakers")
    .upsert({ user_id: user.id, contest_id: contestId, total_points: total }, { onConflict: "user_id,contest_id" });
  if (error) return { ok: false, error: "Couldn't save. Please try again." };
  return { ok: true };
}
