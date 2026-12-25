import type { ChatMessage, ChatRoom } from "@/types/chat";

export const DEFAULT_SUPABASE_URL = "https://vgdlbfukvqjlcrmchjij.supabase.co";

export const STORAGE_KEYS = {
  sessionToken: "tinigramm_session_v2",
  theme: "tinigramm_theme_v1",
  supabaseConfig: "tinigramm_supabase_config_v1",
  localAccounts: "tinigramm_local_accounts_v2",
  localSessionUser: "tinigramm_local_session_v2",
  localRooms: "tinigramm_local_rooms_v2",
  localMembers: "tinigramm_local_members_v2",
  localContacts: "tinigramm_local_contacts_v2",
  localMessages: "tinigramm_local_messages_v2",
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

export interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    label: "Tabassumlar",
    icon: "😀",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "🤣", "😂",
      "🙂", "🙃", "😉", "😊", "😇", "🥰", "😍", "🤩",
      "😘", "😗", "😚", "😋", "😛", "😜", "🤪", "😝",
      "🤑", "🤗", "🤭", "🤫", "🤔", "🤐", "🤨", "😐",
      "😑", "😶", "😏", "😒", "🙄", "😬", "😌", "😔",
      "😪", "😴", "😷", "🤒", "🤕", "🤢", "🤧", "🥵",
      "🥶", "🥴", "😵", "🤯", "🤠", "🥳", "😎", "🤓",
      "🧐", "😕", "😟", "🙁", "😮", "😯", "😲", "😳",
      "🥺", "😦", "😧", "😨", "😰", "😥", "😢", "😭",
      "😱", "😖", "😣", "😞", "😓", "😩", "😫", "🥱",
      "😤", "😡", "😠", "🤬", "😈", "💀", "🤡", "👻",
    ],
  },
  {
    id: "hands",
    label: "Qo'l va Yuraklar",
    icon: "👍",
    emojis: [
      "👍", "👎", "👌", "🤌", "🤏", "✌️", "🤞", "🤟",
      "🤘", "🤙", "👈", "👉", "👆", "👇", "☝️", "👋",
      "🤚", "🖐️", "✋", "🖖", "👏", "🙌", "👐", "🤲",
      "🤝", "🙏", "✍️", "💪", "🦾", "🫶", "❤️", "🧡",
      "💛", "💚", "💙", "💜", "🖤", "🤍", "🤎", "💔",
      "❤️‍🔥", "💕", "💞", "💓", "💗", "💖", "💘", "💝",
    ],
  },
  {
    id: "party",
    label: "Bayram va O'yin",
    icon: "🔥",
    emojis: [
      "🔥", "✨", "🌟", "⭐", "💫", "⚡", "💥", "💢",
      "🎉", "🎊", "🎈", "🎁", "🎂", "🏆", "🥇", "🥈",
      "🥉", "🏅", "🎖️", "⚽", "🏀", "🎮", "🕹️", "🎯",
      "🎲", "🎵", "🎶", "🎤", "🎧", "🎬", "📸", "🚀",
    ],
  },
  {
    id: "nature",
    label: "Tabiat",
    icon: "🌿",
    emojis: [
      "☀️", "🌤️", "⛅", "🌧️", "⛈️", "❄️", "🌈", "🌙",
      "🌍", "🌸", "🌹", "🌺", "🌻", "🌷", "🌱", "🌲",
      "🌳", "🌴", "🍀", "🍁", "🐶", "🐱", "🐼", "🦁",
      "🐯", "🦊", "🐻", "🐰", "🦅", "🦋", "🐝", "🐬",
    ],
  },
  {
    id: "food",
    label: "Taomlar",
    icon: "☕",
    emojis: [
      "☕", "🍵", "🥤", "🧋", "🍎", "🍓", "🍒", "🍉",
      "🍇", "🍌", "🥭", "🍍", "🍕", "🍔", "🍟", "🌭",
      "🥪", "🌮", "🌯", "🍗", "🍖", "🍚", "🍜", "🍝",
      "🍰", "🧁", "🍩", "🍪", "🍫", "🍬", "🍯", "🥐",
    ],
  },
  {
    id: "symbols",
    label: "Belgilar",
    icon: "✅",
    emojis: [
      "✅", "❌", "⚠️", "❗", "❓", "💯", "🔔", "🔕",
      "🔒", "🔓", "🔑", "📌", "📍", "📎", "📝", "📚",
      "💻", "📱", "☎️", "⏰", "⏳", "💎", "👑", "🧿",
    ],
  },
];

export const INITIAL_ROOMS: ChatRoom[] = [
  {
    id: "umumiy",
    name: "Umumiy Chat",
    description: "Barcha Tinigramm foydalanuvchilari uchun umumiy chat",
    kind: "general",
    avatar_color: "#3390ec",
    avatar_url: null,
    owner_id: null,
    my_role: "member",
    member_count: 1,
    created_by: "Tinigramm",
    created_at: "2026-01-01T00:00:00.000Z",
    peer: null,
    last_message: null,
  },
];

export const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome-umumiy-1",
    room_id: "umumiy",
    sender_id: "system-tinigramm",
    sender_name: "Tinigramm",
    sender_color: "#3390ec",
    sender_avatar: null,
    content:
      "Tinigramm'ga xush kelibsiz! Bu umumiy chat — xohlasangiz chatdan chiqib, faqat kontaktlar yoki o'z guruh va kanallaringizda yozishishingiz mumkin.",
    message_type: "text",
    audio_url: null,
    audio_duration: null,
    reply_to_id: null,
    reply_to_sender: null,
    reply_to_content: null,
    created_at: "2026-01-01T00:00:10.000Z",
  },
];

export function normalizePhoneClient(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 9) return `+998${digits}`;
  if (digits.length >= 9 && digits.length <= 15) return `+${digits}`;
  return "";
}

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
