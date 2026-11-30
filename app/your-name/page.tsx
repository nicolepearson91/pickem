import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { guessRealName, realNameOf } from "@/lib/realname";
import { saveRealName } from "./actions";

export const dynamic = "force-dynamic";

/** Asks a player for their real first and last name. Only the pool admin ever sees it. */
export default async function YourNamePage({ searchParams }: { searchParams: Promise<{ err?: string; edit?: string }> }) {
  const { user, profile } = await getViewer();
  if (!user) redirect("/login");
  if (!profile?.is_member && !profile?.is_admin) redirect("/join");
  const { err, edit } = await searchParams;
  const saved = realNameOf(user.user_metadata);
  if (saved && !edit) redirect("/");
  const start = saved ?? guessRealName(user.user_metadata);
  return (
    <div className="mx-auto max-w-sm">
      <form action={saveRealName} className="card space-y-3">
        <h1 className="text-3xl font-bold text-white">{edit ? "Your real name" : "One quick thing"}</h1>
        <p className="text-sm text-slate-300">
          What&apos;s your first and last name? Only the pool admin sees it, so payments and
          winnings go to the right person. Everyone else still sees <strong className="text-white">{profile?.display_name}</strong>.
        </p>
        {edit && <input type="hidden" name="edit" value="1" />}
        <div>
          <label className="label" htmlFor="first">First name</label>
          <input id="first" name="first" className="input" required maxLength={40} autoComplete="given-name"
            autoCapitalize="words" defaultValue={start.first} />
        </div>
        <div>
          <label className="label" htmlFor="last">Last name</label>
          <input id="last" name="last" className="input" required maxLength={40} autoComplete="family-name"
            autoCapitalize="words" defaultValue={start.last} />
        </div>
        {err && <p className="text-sm text-amber-300">{err}</p>}
        <button className="btn-primary w-full py-3 text-base">Save</button>
      </form>
    </div>
  );
}
