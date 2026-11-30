"use server";

import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRealName, realNameMeta } from "@/lib/realname";

export async function saveRealName(formData: FormData) {
  const { user } = await getViewer();
  if (!user) redirect("/login");
  const back = formData.get("edit") ? "/account" : "/";
  const r = checkRealName(String(formData.get("first") || ""), String(formData.get("last") || ""));
  const again = (msg: string) => redirect(`/your-name?${formData.get("edit") ? "edit=1&" : ""}err=${encodeURIComponent(msg)}`);
  if (!r.ok) again(r.error);
  else {
    const { error } = await createAdminClient().auth.admin.updateUserById(user.id, { user_metadata: realNameMeta(r.name) });
    if (error) again(`Couldn't save your name: ${error.message}. Try again in a moment.`);
  }
  redirect(back);
}
