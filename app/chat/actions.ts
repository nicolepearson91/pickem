"use server";

import { getViewer } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { realNameOf } from "@/lib/realname";

type Result = { ok: true } | { ok: false; error: string };

const MAX_CHAT = 500;

/** Posts a chat message as the signed-in player. Runs on the server so only pool members can post. */
export async function postMessage(text: string): Promise<Result> {
  const { user, profile } = await getViewer();
  if (!user) return { ok: false, error: "Please sign in again." };
  if (!profile?.is_member && !profile?.is_admin) return { ok: false, error: "Join the pool first." };
  if (!profile.is_admin && !realNameOf(user.user_metadata)) return { ok: false, error: "Add your name first." };
  const body = text.trim();
  if (!body) return { ok: false, error: "Type a message first." };
  if (body.length > MAX_CHAT) return { ok: false, error: `Keep it under ${MAX_CHAT} characters.` };

  const { error } = await createAdminClient().from("chat_messages").insert({ user_id: user.id, body });
  if (error) return { ok: false, error: "Couldn't send. Please try again." };
  return { ok: true };
}

/** Deletes a message. Players can delete their own; the admin can delete anyone's. */
export async function deleteMessage(id: number): Promise<Result> {
  const { user, profile } = await getViewer();
  if (!user || !profile) return { ok: false, error: "Please sign in again." };
  const db = createAdminClient();
  const { data: msg } = await db.from("chat_messages").select("user_id").eq("id", id).maybeSingle();
  if (!msg) return { ok: true };
  if (msg.user_id !== user.id && !profile.is_admin) return { ok: false, error: "You can only delete your own messages." };
  const { error } = await db.from("chat_messages").delete().eq("id", id);
  if (error) return { ok: false, error: "Couldn't delete. Please try again." };
  return { ok: true };
}
