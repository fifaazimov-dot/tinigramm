export interface ChatUser {
  id: string;
  name: string;
  username?: string;
  color: string;
}

export interface ChatRoom {
  id: string;
  name: string;
  description: string;
  avatar_color: string;
  created_by: string;
  created_at: string;
}

export type MessageType = "text" | "voice";

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_color: string;
  content: string;
  message_type?: MessageType;
  audio_url?: string | null;
  audio_duration?: number | null;
  reply_to_id: string | null;
  reply_to_sender: string | null;
  reply_to_content: string | null;
  created_at: string;
}

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

export type ConnectionMode = "supabase" | "local";
