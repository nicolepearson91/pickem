"use client";

import { useFreshScores } from "./useFreshScores";
import type { LiveGame } from "@/lib/live";

/** Drop into a server-rendered page to keep its scores current. Shows nothing. */
export default function FreshScores({ games }: { games: LiveGame[] }) {
  useFreshScores(games);
  return null;
}
