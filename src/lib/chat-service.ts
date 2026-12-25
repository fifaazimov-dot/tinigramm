import {
  INITIAL_MESSAGES,
  INITIAL_ROOMS,
  STORAGE_KEYS,
  pickColorForName,
  slugifyRoomName,
} from "@/lib/constants";
import { getSupabaseClient } from "@/lib/supabase";
import type { ChatMessage, ChatRoom, ChatUser } from "@/types/chat";

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getLocalRooms(): ChatRoom[] {
  const existing = readLocalJson<ChatRoom[]>(STORAGE_KEYS.localRooms, []);
  if (existing.length > 0) return existing;
  writeLocalJson(STORAGE_KEYS.localRooms, INITIAL_ROOMS);
  return INITIAL_ROOMS;
}

export function getLocalMessages(roomId?: string): ChatMessage[] {
  const existing = readLocalJson<ChatMessage[]>(STORAGE_KEYS.localMessages, []);
  const all = existing.length > 0 ? existing : INITIAL_MESSAGES;
  if (existing.length === 0) {
    writeLocalJson(STORAGE_KEYS.localMessages, INITIAL_MESSAGES);
  }
  return roomId ? all.filter((m) => m.room_id === roomId) : all;
}

export async function fetchRooms(): Promise<{
  rooms: ChatRoom[];
  mode: "supabase" | "local";
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { rooms: getLocalRooms(), mode: "local" };
  }

  const { data, error } = await client
    .from("rooms")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) {
    return {
      rooms: getLocalRooms(),
      mode: "local",
      error: `Supabase xatoligi: ${error.message}`,
    };
  }

  return {
    rooms: (data as ChatRoom[]) ?? [],
    mode: "supabase",
  };
}

export async function fetchMessages(roomId: string): Promise<{
  messages: ChatMessage[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { messages: getLocalMessages(roomId) };
  }

  const { data, error } = await client
    .from("messages")
    .select("*")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error) {
    return {
      messages: getLocalMessages(roomId),
      error: `Xabarlarni yuklashda xatolik: ${error.message}`,
    };
  }

  return { messages: (data as ChatMessage[]) ?? [] };
}

export async function sendMessage(params: {
  roomId: string;
  user: ChatUser;
  content: string;
  replyTo?: ChatMessage | null;
}): Promise<{ message?: ChatMessage; error?: string }> {
  const cleanContent = params.content.trim();
  if (!cleanContent) return { error: "Bo'sh xabar yuborib bo'lmaydi." };

  const client = getSupabaseClient();
  const payload = {
    room_id: params.roomId,
    sender_id: params.user.id,
    sender_name: params.user.name,
    sender_color: params.user.color,
    content: cleanContent,
    reply_to_id: params.replyTo?.id ?? null,
    reply_to_sender: params.replyTo?.sender_name ?? null,
    reply_to_content: params.replyTo ? params.replyTo.content.slice(0, 140) : null,
  };

  if (!client) {
    const newMessage: ChatMessage = {
      id: typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `msg-${Date.now()}`,
      ...payload,
      created_at: new Date().toISOString(),
    };
    const all = getLocalMessages();
    writeLocalJson(STORAGE_KEYS.localMessages, [...all, newMessage]);
    broadcastLocalChange({ type: "message", message: newMessage });
    return { message: newMessage };
  }

  const { data, error } = await client
    .from("messages")
    .insert(payload)
    .select("*")
    .single();

  if (error) {
    return { error: `Xabar yuborilmadi: ${error.message}` };
  }

  return { message: data as ChatMessage };
}

export async function createRoom(params: {
  name: string;
  description: string;
  user: ChatUser;
}): Promise<{ room?: ChatRoom; error?: string }> {
  const cleanName = params.name.trim();
  if (!cleanName) return { error: "Chat nomini kiriting." };

  const newRoom: ChatRoom = {
    id: slugifyRoomName(cleanName),
    name: cleanName.slice(0, 60),
    description: params.description.trim().slice(0, 160),
    avatar_color: pickColorForName(cleanName),
    created_by: params.user.name,
    created_at: new Date().toISOString(),
  };

  const client = getSupabaseClient();
  if (!client) {
    const rooms = getLocalRooms();
    writeLocalJson(STORAGE_KEYS.localRooms, [...rooms, newRoom]);
    broadcastLocalChange({ type: "room", room: newRoom });
    return { room: newRoom };
  }

  const { data, error } = await client
    .from("rooms")
    .insert({
      id: newRoom.id,
      name: newRoom.name,
      description: newRoom.description,
      avatar_color: newRoom.avatar_color,
      created_by: newRoom.created_by,
    })
    .select("*")
    .single();

  if (error) {
    return { error: `Chat yaratilmadi: ${error.message}` };
  }

  return { room: data as ChatRoom };
}

type LocalBroadcastEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "room"; room: ChatRoom };

export function broadcastLocalChange(event: LocalBroadcastEvent): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("tinigramm-local-sync");
  channel.postMessage(event);
  channel.close();
}
