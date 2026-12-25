import type { ChatMessage, ChatRoom } from "@/types/chat";

export const DEFAULT_SUPABASE_URL = "https://vgdlbfukvqjlcrmchjij.supabase.co";

export const STORAGE_KEYS = {
  user: "tinigramm_user_v1",
  theme: "tinigramm_theme_v1",
  supabaseConfig: "tinigramm_supabase_config_v1",
  localRooms: "tinigramm_local_rooms_v1",
  localMessages: "tinigramm_local_messages_v1",
} as const;

export const AVATAR_PALETTE = [
  "#3390ec",
  "#e17076",
  "#7bc862",
  "#e5a64e",
  "#8774e1",
  "#ee7aae",
  "#6ec9cb",
  "#f08a4b",
] as const;

export const QUICK_EMOJIS = [
  "👍",
  "❤️",
  "😂",
  "🔥",
  "🎉",
  "👏",
  "😍",
  "🤝",
  "😎",
  "🙏",
  "✨",
  "🚀",
] as const;

export const INITIAL_ROOMS: ChatRoom[] = [
  {
    id: "umumiy",
    name: "Umumiy Chat",
    description: "Barcha foydalanuvchilar uchun umumiy suhbat xonasi",
    avatar_color: "#3390ec",
    created_by: "Tinigramm",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "it-suhbat",
    name: "Dasturlash & IT",
    description: "Kod, loyihalar va texnologiyalar haqida",
    avatar_color: "#8774e1",
    created_by: "Tinigramm",
    created_at: "2026-01-01T00:01:00.000Z",
  },
  {
    id: "erkin-mavzu",
    name: "Erkin Suhbat",
    description: "Tanishuv va erkin muloqot",
    avatar_color: "#48b868",
    created_by: "Tinigramm",
    created_at: "2026-01-01T00:02:00.000Z",
  },
];

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome-umumiy-1",
    room_id: "umumiy",
    sender_id: "system-tinigramm",
    sender_name: "Tinigramm",
    sender_color: "#3390ec",
    content:
      "Tinigramm'ga xush kelibsiz! Bu Telegram uslubidagi tezkor suhbat ilovasi. Xabar yozib ko'ring!",
    message_type: "text",
    audio_url: null,
    audio_duration: null,
    reply_to_id: null,
    reply_to_sender: null,
    reply_to_content: null,
    created_at: "2026-01-01T00:00:10.000Z",
  },
  {
    id: "welcome-it-1",
    room_id: "it-suhbat",
    sender_id: "system-tinigramm",
    sender_name: "Tinigramm",
    sender_color: "#8774e1",
    content: "Next.js, Supabase va Vercel loyihalari bo'yicha fikr almashing.",
    message_type: "text",
    audio_url: null,
    audio_duration: null,
    reply_to_id: null,
    reply_to_sender: null,
    reply_to_content: null,
    created_at: "2026-01-01T00:01:10.000Z",
  },
];

export function pickColorForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_PALETTE.length;
  return AVATAR_PALETTE[index];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "T";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function formatTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("uz-UZ", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function slugifyRoomName(name: string): string {
  const clean = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 6);
  return clean ? `${clean}-${suffix}` : `chat-${suffix}`;
}
