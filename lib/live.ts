import type { Game } from "./types.ts";

export type LiveGame = Pick<Game, "state" | "kickoff">;

/** True while a game is underway, should have started, or kicks off within 5 minutes. */
export function needsScores(games: LiveGame[], now = Date.now()): boolean {
  return games.some(
    (g) => g.state === "in" || (g.state === "pre" && new Date(g.kickoff).getTime() < now + 5 * 60_000),
  );
}
