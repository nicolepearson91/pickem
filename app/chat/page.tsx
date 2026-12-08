import { requireMember } from "@/lib/auth";
import ChatRoom, { type ChatMessage } from "@/components/ChatRoom";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const { supabase, user, profile } = await requireMember();
  const { data, error } = await supabase.from("chat_messages")
    .select("id, user_id, body, created_at, profiles(display_name)")
    .order("created_at", { ascending: false }).limit(150);

  const messages: ChatMessage[] = ((data ?? []) as unknown as {
    id: number; user_id: string; body: string; created_at: string; profiles: { display_name: string } | null;
  }[]).map((m) => ({ id: m.id, user_id: m.user_id, body: m.body, created_at: m.created_at, name: m.profiles?.display_name ?? "Former player" }))
    .reverse();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-3xl font-black">Chat</h1>
        <p className="text-slate-500">Talk trash with everyone in the pool.{profile.is_admin ? " Tap any message to delete it." : " Tap your own message to delete it."}</p>
      </div>
      {error ? (
        <div className="card text-slate-400">
          The chat room is almost ready. {profile.is_admin ? "Run the chat setup in Supabase to turn it on." : "Check back soon."}
        </div>
      ) : (
        <ChatRoom messages={messages} me={user.id} isAdmin={profile.is_admin} />
      )}
    </div>
  );
}
