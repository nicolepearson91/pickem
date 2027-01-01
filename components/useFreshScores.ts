"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { needsScores, type LiveGame } from "@/lib/live";

const EVERY_MS = 60_000;

/**
 * Keeps scores on the page current. Once a minute it checks whether any game is on and, if so, nudges
 * the score sync and reloads the page's data. The check runs against the clock each time, so a page
 * opened before kickoff starts updating by itself. Phones freeze pages in the background, so it also
 * catches up the moment the app comes back to the front.
 */
export function useFreshScores(games: LiveGame[]) {
  const router = useRouter();
  const latest = useRef(games);
  useEffect(() => { latest.current = games; }, [games]);

  useEffect(() => {
    let stopped = false;
    let lastWake = 0;
    const update = async () => {
      if (document.visibilityState !== "visible" || !needsScores(latest.current)) return;
      try { await fetch("/api/sync-scores", { method: "POST" }); } catch { /* offline: try again next minute */ }
      if (!stopped) router.refresh();
    };
    const wake = () => {
      // Coming back fires several of these events at once; one catch-up is enough.
      if (document.visibilityState !== "visible" || Date.now() - lastWake < 2_000) return;
      lastWake = Date.now();
      router.refresh();
      update();
    };
    update();
    const t = setInterval(update, EVERY_MS);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    window.addEventListener("online", wake);
    return () => {
      stopped = true;
      clearInterval(t);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pageshow", wake);
      window.removeEventListener("online", wake);
    };
  }, [router]);
}
