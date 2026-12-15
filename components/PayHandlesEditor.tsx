"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePayHandles } from "@/app/admin/actions";
import type { PayHandles } from "@/lib/payHandles";

/** Admin form for the Venmo / Cash App / Apple Pay names a player pays from. */
export default function PayHandlesEditor({ id, name, handles }: { id: string; name: string; handles: PayHandles }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const empty = !handles.venmo && !handles.cashapp && !handles.applecash && !handles.note;

  if (!open) {
    return (
      <button className="btn-ghost" onClick={() => { setOpen(true); setMsg(null); }}>
        {empty ? "Add payment names" : "Edit payment names"}
      </button>
    );
  }

  return (
    <form className="w-full space-y-2 rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const r = await savePayHandles(id, data);
          setMsg(r.ok ? { ok: true, text: r.message } : { ok: false, text: r.error });
          if (r.ok) { setOpen(false); router.refresh(); }
        });
      }}>
      <p className="text-slate-300">How does <strong className="text-white">{name}</strong> send you money? Only you see this.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor={`venmo-${id}`}>Venmo</label>
          <input id={`venmo-${id}`} name="venmo" className="input py-1.5" placeholder="@their-name" maxLength={41} defaultValue={handles.venmo ? `@${handles.venmo}` : ""} />
        </div>
        <div>
          <label className="label" htmlFor={`cashapp-${id}`}>Cash App</label>
          <input id={`cashapp-${id}`} name="cashapp" className="input py-1.5" placeholder="$TheirTag" maxLength={41} defaultValue={handles.cashapp ? `$${handles.cashapp}` : ""} />
        </div>
        <div>
          <label className="label" htmlFor={`apple-${id}`}>Apple Pay phone or email</label>
          <input id={`apple-${id}`} name="applecash" className="input py-1.5" placeholder="(555) 555-1234" maxLength={60} defaultValue={handles.applecash ?? ""} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor={`note-${id}`}>Note (optional)</label>
        <input id={`note-${id}`} name="note" className="input py-1.5" placeholder="e.g. pays from his wife's Venmo" maxLength={80} defaultValue={handles.note ?? ""} />
      </div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
      {msg && !msg.ok && <p className="text-amber-300">{msg.text}</p>}
    </form>
  );
}
