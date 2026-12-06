"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { deleteMessage, postMessage } from "@/app/chat/actions";

export interface ChatMessage { id: number; user_id: string; body: string; created_at: string; name: string }

const MAX = 500;

function when(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  return d.toLocaleString(undefined, sameDay
    ? { hour: "numeric", minute: "2-digit" }
    : { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function ChatRoom({ messages, me, isAdmin }: { messages: ChatMessage[]; me: string; isAdmin: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [hidden, setHidden] = useState<Set<number>>(new Set());
  const [mounted, setMounted] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setMounted(true), []);

  // Live updates: re-load the messages whenever anyone posts or deletes.
  useEffect(() => {
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 250);
    };
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;
      if (session) await supabase.realtime.setAuth(session.access_token);
      channel = supabase.channel("chat")
        .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, refresh)
        .subscribe();
    })();
    // Catch up when the phone comes back from the background.
    const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisible);
      if (channel) supabase.removeChannel(channel);
    };
  }, [router]);

  const lastId = messages.at(-1)?.id;
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [lastId]);

  const send = () => {
    const body = text.trim();
    if (!body || pending) return;
    setError("");
    start(async () => {
      const r = await postMessage(body);
      if (r.ok) { setText(""); router.refresh(); } else setError(r.error);
    });
  };

  const remove = (id: number) => {
    setHidden((h) => new Set(h).add(id));
    start(async () => {
      const r = await deleteMessage(id);
      if (!r.ok) { setError(r.error); setHidden((h) => { const n = new Set(h); n.delete(id); return n; }); }
      router.refresh();
    });
  };

  const shown = messages.filter((m) => !hidden.has(m.id));

  return (
    <div className="card flex flex-col p-0">
      <div className="max-h-[calc(100dvh-20rem)] min-h-[16rem] space-y-3 overflow-y-auto p-4">
        {shown.length === 0 && <p className="py-10 text-center text-slate-500">No messages yet. Say something! 🏈</p>}
        {shown.map((m, i) => {
          const mine = m.user_id === me;
          const sameAsPrev = i > 0 && shown[i - 1].user_id === m.user_id;
          return (
            <div key={m.id} className={`group flex flex-col ${mine ? "items-end" : "items-start"}`}>
              {!sameAsPrev && (
                <div className={`mb-0.5 text-xs font-semibold ${mine ? "text-emerald-400" : "text-slate-400"}`}>
                  {mine ? "You" : m.name}
                </div>
              )}
              <div className={`flex max-w-[85%] items-end gap-1.5 ${mine ? "flex-row-reverse" : ""}`}>
                <div className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${
                  mine ? "rounded-br-md bg-emerald-400 text-slate-950" : "rounded-bl-md bg-slate-800 text-slate-100"}`}>
                  {m.body}
                </div>
                {(mine || isAdmin) && (
                  <button type="button" onClick={() => remove(m.id)} aria-label="Delete message"
                    className="shrink-0 rounded-full px-1.5 text-xs text-slate-600 hover:text-red-400">✕</button>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-600" suppressHydrationWarning>{mounted ? when(m.created_at) : ""}</div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      <form className="flex items-end gap-2 border-t border-slate-800 p-3"
        onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, MAX))} rows={1} maxLength={MAX}
          placeholder="Message the pool…" className="input max-h-32 min-h-[2.75rem] resize-none text-base"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button className="btn-primary h-[2.75rem]" disabled={pending || !text.trim()}>Send</button>
      </form>
      {error && <p className="px-4 pb-3 text-sm text-red-400">{error}</p>}
    </div>
  );
}
