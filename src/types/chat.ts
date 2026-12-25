export interface ChatUser {
  id: string;
  phone: string;
  name: string;
  username?: string | null;
  color: string;
  avatar_url?: string | null;
}

export interface ChatPeer {
  id: string;
  name: string;
  username?: string | null;
  phone: string;
  color: string;
  avatar_url?: string | null;
}

export type RoomKind = "general" | "dm" | "group" | "channel";
export type RoomRole = "owner" | "admin" | "member";
export type MessageType = "text" | "voice";

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_color: string;
  sender_avatar?: string | null;
  content: string;
  message_type?: MessageType;
  audio_url?: string | null;
  audio_duration?: number | null;
  reply_to_id: string | null;
  reply_to_sender: string | null;
  reply_to_content: string | null;
  created_at: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  description: string;
  kind: RoomKind;
  avatar_color: string;
  avatar_url?: string | null;
  owner_id?: string | null;
  my_role?: RoomRole;
  member_count?: number;
  created_by: string;
  created_at: string;
  peer?: ChatPeer | null;
  last_message?: ChatMessage | null;
}

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

export type ConnectionMode = "supabase" | "local";
