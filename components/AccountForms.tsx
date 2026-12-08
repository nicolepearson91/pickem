"use client";

import { useState, useTransition } from "react";
import { changePassword, changePin, rename, savePayoutInfo } from "@/app/account/actions";
import type { PayMethod } from "@/lib/types";

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-amber-300"}`}>{msg.text}</p>;
}

export function NameForm({ name, usesPin }: { name: string; usesPin: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-3" action={(fd) => start(async () => {
      const r = await rename(fd);
      setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
    })}>
      <h1 className="text-2xl font-black">Your account</h1>
      <div>
        <label className="label" htmlFor="name">Name on the leaderboard</label>
        <input id="name" name="name" className="input" defaultValue={name} maxLength={24} required />
        {usesPin && <p className="mt-1 text-xs text-slate-400">You also sign in with this name.</p>}
      </div>
      <Status msg={msg} />
      <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);

export function PinForm() {
  const [cur, setCur] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const field = (id: string, label: string, v: string, set: (s: string) => void, ac: string) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type="password" inputMode="numeric" pattern="\d{4}" maxLength={4} required autoComplete={ac}
        className="input text-center font-mono text-2xl tracking-[0.6em]" value={v} onChange={(e) => set(digits(e.target.value))} />
    </div>
  );
  return (
    <form className="card space-y-3" onSubmit={(e) => {
      e.preventDefault();
      if (pin !== pin2) return setMsg({ ok: false, text: "Those new PINs don't match." });
      start(async () => {
        const r = await changePin(cur, pin);
        if (!r.ok) return setMsg({ ok: false, text: r.error });
        setCur(""); setPin(""); setPin2("");
        setMsg({ ok: true, text: "PIN changed. Use the new one next time you sign in." });
      });
    }}>
      <h2 className="text-lg font-bold">Change your PIN</h2>
      {field("curpin", "Current PIN", cur, setCur, "current-password")}
      {field("newpin", "New 4-digit PIN", pin, setPin, "new-password")}
      {field("newpin2", "Type the new PIN again", pin2, setPin2, "new-password")}
      <Status msg={msg} />
      <button className="btn-primary" disabled={pending || cur.length !== 4 || pin.length !== 4}>{pending ? "Saving…" : "Change PIN"}</button>
    </form>
  );
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-3" onSubmit={(e) => {
      e.preventDefault();
      if (pw !== pw2) return setMsg({ ok: false, text: "Those new passwords don't match." });
      start(async () => {
        const r = await changePassword(cur, pw);
        if (!r.ok) return setMsg({ ok: false, text: r.error });
        setCur(""); setPw(""); setPw2("");
        setMsg({ ok: true, text: "Password changed." });
      });
    }}>
      <h2 className="text-lg font-bold">{hasPassword ? "Change your password" : "Set a password"}</h2>
      {!hasPassword && <p className="text-sm text-slate-400">You signed in with Google or an email link. Set a password to also sign in with your email and password.</p>}
      {hasPassword && (
        <div>
          <label className="label" htmlFor="curpw">Current password</label>
          <input id="curpw" type="password" className="input" required autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
        </div>
      )}
      <div>
        <label className="label" htmlFor="newpw">New password</label>
        <input id="newpw" type="password" className="input" required minLength={6} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="newpw2">Type it again</label>
        <input id="newpw2" type="password" className="input" required minLength={6} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      </div>
      <Status msg={msg} />
      <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : hasPassword ? "Change password" : "Set password"}</button>
    </form>
  );
}

const PAY_CHOICES: { key: PayMethod; label: string; icon: string }[] = [
  { key: "venmo", label: "Venmo", icon: "💙" },
  { key: "cashapp", label: "Cash App", icon: "💚" },
  { key: "applecash", label: "Apple Pay", icon: "🍎" },
  { key: "cash", label: "Cash", icon: "💵" },
];

export function PayoutInfoForm({ venmo, cashapp, applecash, method: initial }: {
  venmo: string; cashapp: string; applecash: string; method: PayMethod | null;
}) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [method, setMethod] = useState<PayMethod | null>(initial);
  // Every field stays in the form (hidden when not chosen) so switching doesn't erase what was saved.
  const field = (key: PayMethod, id: string, label: string, placeholder: string, value: string, type = "text") => (
    <div className={method === key ? "" : "hidden"}>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} name={id} type={type} className="input" placeholder={placeholder} defaultValue={value} maxLength={60} />
    </div>
  );
  return (
    <form className="card space-y-3" action={(fd) => start(async () => {
      const r = await savePayoutInfo(fd);
      setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
    })}>
      <h2 className="text-lg font-bold">How do you want to get paid if you win?</h2>
      <p className="text-sm text-slate-400">Only you and the pool admin can see this.</p>
      <div role="radiogroup" aria-label="How you want to get paid" className="grid grid-cols-2 gap-2">
        {PAY_CHOICES.map((c) => (
          <label key={c.key} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-3 font-semibold transition ${
            method === c.key ? "border-emerald-400 bg-emerald-950 text-emerald-300" : "border-slate-700 bg-slate-900 text-slate-200"}`}>
            <input type="radio" name="method" value={c.key} className="sr-only" checked={method === c.key}
              onChange={() => { setMethod(c.key); setMsg(null); }} />
            <span aria-hidden>{c.icon}</span>{c.label}
          </label>
        ))}
      </div>
      {field("venmo", "venmo", "Your Venmo username", "@your-name", venmo)}
      {field("cashapp", "cashapp", "Your Cash App $cashtag", "$YourTag", cashapp)}
      {field("applecash", "applecash", "Phone number or email for Apple Pay", "(555) 123-4567", applecash)}
      {method === "cash" && <p className="text-sm text-slate-400">The pool admin will hand you cash.</p>}
      <Status msg={msg} />
      <button className="btn-primary" disabled={pending || !method}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
