import {
  INITIAL_MESSAGES,
  INITIAL_ROOMS,
  STORAGE_KEYS,
  normalizePhoneClient,
  pickColorForName,
} from "@/lib/constants";
import { getSupabaseClient } from "@/lib/supabase";
import type { ChatMessage, ChatPeer, ChatRoom, ChatUser } from "@/types/chat";

interface LocalAccountRecord {
  user: ChatUser;
  password: string;
}

type LocalBroadcastEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "delete"; messageId: string; roomId: string }
  | { type: "room"; room: ChatRoom };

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

export function getSavedSessionToken(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(STORAGE_KEYS.sessionToken) ?? "";
}

export function setSavedSessionToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (!token) {
    window.localStorage.removeItem(STORAGE_KEYS.sessionToken);
  } else {
    window.localStorage.setItem(STORAGE_KEYS.sessionToken, token);
  }
}

function isSchemaMissingError(message: string, code?: string): boolean {
  return (
    code === "PGRST202" ||
    message.includes("Could not find the function") ||
    message.includes("schema cache")
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Audio ma'lumotini o'qib bo'lmadi."));
    };
    reader.onerror = () => reject(new Error("Audio o'qishda xatolik yuz berdi."));
    reader.readAsDataURL(blob);
  });
}

function getAudioExtension(mimeType: string): string {
  const base = mimeType.split(";")[0].trim().toLowerCase();
  if (base.includes("mp4") || base.includes("m4a")) return "mp4";
  if (base.includes("ogg")) return "ogg";
  if (base.includes("mpeg")) return "mp3";
  if (base.includes("wav")) return "wav";
  if (base.includes("aac")) return "aac";
  return "webm";
}

function getLocalMembersMap(): Record<string, string[]> {
  return readLocalJson<Record<string, string[]>>(STORAGE_KEYS.localMembers, {});
}

function generateUniqueLocalUsername(
  name: string,
  accounts: LocalAccountRecord[],
  excludeUserId?: string,
): string {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 16) || "user";
  const prefix = base.length >= 2 ? base : "user";

  while (true) {
    const suffix = Math.random().toString(36).slice(2, 7);
    const candidate = `${prefix}_${suffix}`;
    const taken = accounts.some(
      (a) => a.user.id !== excludeUserId && a.user.username === candidate,
    );
    if (!taken) return candidate;
  }
}

function getLocalRoomsAll(): ChatRoom[] {
  const existing = readLocalJson<ChatRoom[]>(STORAGE_KEYS.localRooms, []);
  if (existing.length > 0) return existing;
  writeLocalJson(STORAGE_KEYS.localRooms, INITIAL_ROOMS);
  return INITIAL_ROOMS;
}

function getLocalMessagesAll(): ChatMessage[] {
  const existing = readLocalJson<ChatMessage[]>(STORAGE_KEYS.localMessages, []);
  if (existing.length > 0) return existing;
  writeLocalJson(STORAGE_KEYS.localMessages, INITIAL_MESSAGES);
  return INITIAL_MESSAGES;
}

export function broadcastLocalChange(event: LocalBroadcastEvent): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel("tinigramm-local-sync");
  channel.postMessage(event);
  channel.close();
}

export async function restoreSession(): Promise<{
  user: ChatUser | null;
  mode: "supabase" | "local";
  schemaOutdated?: boolean;
}> {
  const client = getSupabaseClient();
  const token = getSavedSessionToken();

  if (!client) {
    const localUser = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    return { user: localUser, mode: "local" };
  }

  if (!token) {
    // Check if schema is ready with a lightweight invalid-token probe only when needed during auth
    return { user: null, mode: "supabase" };
  }

  const { data, error } = await client.rpc("tinigramm_get_session", {
    p_session_token: token,
  });

  if (error) {
    if (isSchemaMissingError(error.message, error.code)) {
      return { user: null, mode: "supabase", schemaOutdated: true };
    }
    setSavedSessionToken(null);
    return { user: null, mode: "supabase" };
  }

  const result = data as { user?: ChatUser } | null;
  return { user: result?.user ?? null, mode: "supabase" };
}

export async function registerAccount(params: {
  phone: string;
  password: string;
  name: string;
  username?: string;
  color: string;
  avatarUrl?: string | null;
}): Promise<{ user?: ChatUser; error?: string; schemaOutdated?: boolean }> {
  const phone = normalizePhoneClient(params.phone);
  if (!phone) {
    return { error: "Telefon raqamini to'g'ri kiriting (masalan: +998901234567)." };
  }
  if (params.password.length < 4) {
    return { error: "Parol kamida 4 ta belgidan iborat bo'lishi kerak." };
  }
  const cleanName = params.name.trim();
  if (cleanName.length < 2) {
    return { error: "Ism kamida 2 ta harfdan iborat bo'lishi kerak." };
  }

  const client = getSupabaseClient();
  if (!client) {
    const accounts = readLocalJson<LocalAccountRecord[]>(STORAGE_KEYS.localAccounts, []);
    if (accounts.some((a) => a.user.phone === phone)) {
      return { error: "Bu telefon raqam allaqachon ro'yxatdan o'tgan." };
    }
    const requestedUsername = params.username
      ?.trim()
      .replace(/^@+/, "")
      .toLowerCase();
    if (requestedUsername) {
      if (!/^[a-z0-9_]{3,30}$/.test(requestedUsername)) {
        return {
          error:
            "Username faqat lotin harflari, raqam va _ dan (3-30 belgi) iborat bo'lishi kerak.",
        };
      }
      if (accounts.some((a) => a.user.username === requestedUsername)) {
        return { error: "Bu @username allaqachon band." };
      }
    }
    const finalUsername =
      requestedUsername || generateUniqueLocalUsername(cleanName, accounts);

    const user: ChatUser = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `user-${Date.now()}`,
      phone,
      name: cleanName.slice(0, 50),
      username: finalUsername,
      color: params.color,
      avatar_url: params.avatarUrl ?? null,
    };
    writeLocalJson(STORAGE_KEYS.localAccounts, [...accounts, { user, password: params.password }]);
    writeLocalJson(STORAGE_KEYS.localSessionUser, user);
    setSavedSessionToken(`local-${user.id}`);

    const members = getLocalMembersMap();
    const umumiyMembers = new Set(members["umumiy"] ?? []);
    umumiyMembers.add(user.id);
    members["umumiy"] = [...umumiyMembers];
    writeLocalJson(STORAGE_KEYS.localMembers, members);

    return { user };
  }

  const { data, error } = await client.rpc("tinigramm_register", {
    p_phone: phone,
    p_password: params.password,
    p_name: cleanName,
    p_username: params.username?.trim() || null,
    p_color: params.color,
    p_avatar_url: params.avatarUrl || null,
  });

  if (error) {
    if (isSchemaMissingError(error.message, error.code)) {
      return {
        schemaOutdated: true,
        error: "Supabase bazasi yangilanmagan. Yangi SQL skriptni Supabase SQL Editor'da ishga tushiring.",
      };
    }
    return { error: error.message };
  }

  const res = data as { session_token: string; user: ChatUser };
  setSavedSessionToken(res.session_token);
  return { user: res.user };
}

export async function loginAccount(params: {
  phone: string;
  password: string;
}): Promise<{ user?: ChatUser; error?: string; schemaOutdated?: boolean }> {
  const phone = normalizePhoneClient(params.phone);
  if (!phone || !params.password) {
    return { error: "Telefon raqam va parolni kiriting." };
  }

  const client = getSupabaseClient();
  if (!client) {
    const accounts = readLocalJson<LocalAccountRecord[]>(STORAGE_KEYS.localAccounts, []);
    const found = accounts.find((a) => a.user.phone === phone && a.password === params.password);
    if (!found) {
      return { error: "Telefon raqam yoki parol noto'g'ri." };
    }
    writeLocalJson(STORAGE_KEYS.localSessionUser, found.user);
    setSavedSessionToken(`local-${found.user.id}`);
    return { user: found.user };
  }

  const { data, error } = await client.rpc("tinigramm_login", {
    p_phone: phone,
    p_password: params.password,
  });

  if (error) {
    if (isSchemaMissingError(error.message, error.code)) {
      return {
        schemaOutdated: true,
        error: "Supabase bazasi yangilanmagan. Yangi SQL skriptni Supabase SQL Editor'da ishga tushiring.",
      };
    }
    return { error: error.message };
  }

  const res = data as { session_token: string; user: ChatUser };
  setSavedSessionToken(res.session_token);
  return { user: res.user };
}

export async function logoutAccount(): Promise<void> {
  const client = getSupabaseClient();
  const token = getSavedSessionToken();
  setSavedSessionToken(null);

  if (!client) {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEYS.localSessionUser);
    }
    return;
  }

  if (token) {
    await client.rpc("tinigramm_logout", { p_session_token: token });
  }
}

export async function updateProfile(params: {
  name: string;
  username?: string | null;
  color: string;
  avatarUrl?: string | null;
}): Promise<{ user?: ChatUser; error?: string }> {
  const client = getSupabaseClient();
  const token = getSavedSessionToken();

  if (!client) {
    const current = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    if (!current) return { error: "Sessiya topilmadi." };
    const accounts = readLocalJson<LocalAccountRecord[]>(STORAGE_KEYS.localAccounts, []);
    const requestedUsername = params.username
      ?.trim()
      .replace(/^@+/, "")
      .toLowerCase();
    if (requestedUsername) {
      if (!/^[a-z0-9_]{3,30}$/.test(requestedUsername)) {
        return {
          error:
            "Username faqat lotin harflari, raqam va _ dan (3-30 belgi) iborat bo'lishi kerak.",
        };
      }
      if (
        accounts.some(
          (a) => a.user.id !== current.id && a.user.username === requestedUsername,
        )
      ) {
        return { error: "Bu @username allaqachon band." };
      }
    }
    const finalUsername =
      requestedUsername ||
      current.username ||
      generateUniqueLocalUsername(params.name, accounts, current.id);

    const updated: ChatUser = {
      ...current,
      name: params.name.trim().slice(0, 50),
      username: finalUsername,
      color: params.color,
      avatar_url: params.avatarUrl ?? null,
    };
    writeLocalJson(
      STORAGE_KEYS.localAccounts,
      accounts.map((a) => (a.user.id === updated.id ? { ...a, user: updated } : a)),
    );
    writeLocalJson(STORAGE_KEYS.localSessionUser, updated);
    return { user: updated };
  }

  const { data, error } = await client.rpc("tinigramm_update_profile", {
    p_session_token: token,
    p_name: params.name.trim(),
    p_username: params.username?.trim() || null,
    p_color: params.color,
    p_avatar_url: params.avatarUrl || null,
  });

  if (error) return { error: error.message };
  return { user: (data as { user: ChatUser }).user };
}

export async function deleteAccountCompletely(): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  const token = getSavedSessionToken();

  if (!client) {
    const current = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    if (current) {
      const accounts = readLocalJson<LocalAccountRecord[]>(STORAGE_KEYS.localAccounts, []);
      writeLocalJson(
        STORAGE_KEYS.localAccounts,
        accounts.filter((a) => a.user.id !== current.id),
      );
      const messages = getLocalMessagesAll();
      writeLocalJson(
        STORAGE_KEYS.localMessages,
        messages.filter((m) => m.sender_id !== current.id),
      );
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEYS.localSessionUser);
    }
    setSavedSessionToken(null);
    return {};
  }

  const { error } = await client.rpc("tinigramm_delete_account", {
    p_session_token: token,
  });

  if (error) return { error: error.message };
  setSavedSessionToken(null);
  return {};
}

export async function fetchMyChats(user: ChatUser): Promise<{
  rooms: ChatRoom[];
  contacts: ChatPeer[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    const allRooms = getLocalRoomsAll();
    const members = getLocalMembersMap();
    const allMsgs = getLocalMessagesAll();
    const myRooms = allRooms
      .filter((r) => (members[r.id] ?? []).includes(user.id))
      .map((r) => {
        const roomMsgs = allMsgs.filter((m) => m.room_id === r.id);
        return {
          ...r,
          last_message: roomMsgs[roomMsgs.length - 1] ?? null,
        };
      });
    const contacts = readLocalJson<ChatPeer[]>(STORAGE_KEYS.localContacts, []);
    return { rooms: myRooms, contacts };
  }

  const { data, error } = await client.rpc("tinigramm_list_chats", {
    p_session_token: getSavedSessionToken(),
  });

  if (error) {
    return { rooms: [], contacts: [], error: error.message };
  }

  const parsed = data as { rooms?: ChatRoom[]; contacts?: ChatPeer[] };
  return {
    rooms: parsed.rooms ?? [],
    contacts: parsed.contacts ?? [],
  };
}

export async function findUserByQuery(query: string): Promise<{
  user?: ChatPeer | null;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    const cleanPhone = normalizePhoneClient(query);
    const cleanUser = query.trim().replace(/^@+/, "").toLowerCase();
    const accounts = readLocalJson<LocalAccountRecord[]>(STORAGE_KEYS.localAccounts, []);
    const current = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    const match = accounts.find(
      (a) =>
        a.user.id !== current?.id &&
        ((cleanPhone && a.user.phone === cleanPhone) ||
          (cleanUser && a.user.username === cleanUser)),
    );
    return {
      user: match
        ? {
            id: match.user.id,
            name: match.user.name,
            username: match.user.username,
            phone: match.user.phone,
            color: match.user.color,
            avatar_url: match.user.avatar_url,
          }
        : null,
    };
  }

  const { data, error } = await client.rpc("tinigramm_find_user", {
    p_session_token: getSavedSessionToken(),
    p_query: query.trim(),
  });

  if (error) return { error: error.message };
  return { user: (data as { user: ChatPeer | null }).user };
}

export async function startDirectChat(targetUserId: string): Promise<{
  room?: ChatRoom;
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    const current = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    const accounts = readLocalJson<LocalAccountRecord[]>(STORAGE_KEYS.localAccounts, []);
    const target = accounts.find((a) => a.user.id === targetUserId)?.user;
    if (!current || !target) return { error: "Foydalanuvchi topilmadi." };

    const contacts = readLocalJson<ChatPeer[]>(STORAGE_KEYS.localContacts, []);
    if (!contacts.some((c) => c.id === target.id)) {
      writeLocalJson(STORAGE_KEYS.localContacts, [
        ...contacts,
        {
          id: target.id,
          name: target.name,
          username: target.username,
          phone: target.phone,
          color: target.color,
          avatar_url: target.avatar_url,
        },
      ]);
    }

    const roomId =
      current.id < target.id
        ? `dm-${current.id}-${target.id}`
        : `dm-${target.id}-${current.id}`;
    const rooms = getLocalRoomsAll();
    let room = rooms.find((r) => r.id === roomId);
    if (!room) {
      room = {
        id: roomId,
        name: target.name,
        description: target.username ? `@${target.username}` : target.phone,
        kind: "dm",
        avatar_color: target.color,
        avatar_url: target.avatar_url,
        my_role: "member",
        member_count: 2,
        created_by: "DM",
        created_at: new Date().toISOString(),
        peer: {
          id: target.id,
          name: target.name,
          username: target.username,
          phone: target.phone,
          color: target.color,
          avatar_url: target.avatar_url,
        },
      };
      writeLocalJson(STORAGE_KEYS.localRooms, [...rooms, room]);
    }
    const members = getLocalMembersMap();
    members[roomId] = [current.id, target.id];
    writeLocalJson(STORAGE_KEYS.localMembers, members);
    return { room };
  }

  const { data, error } = await client.rpc("tinigramm_start_dm", {
    p_session_token: getSavedSessionToken(),
    p_target_user_id: targetUserId,
  });

  if (error) return { error: error.message };
  return { room: (data as { room: ChatRoom }).room };
}

export async function createGroupOrChannel(params: {
  kind: "group" | "channel";
  name: string;
  description: string;
  user: ChatUser;
}): Promise<{ room?: ChatRoom; error?: string }> {
  const cleanName = params.name.trim();
  if (!cleanName) return { error: "Nomini kiriting." };

  const color = pickColorForName(cleanName);
  const client = getSupabaseClient();
  if (!client) {
    const newRoom: ChatRoom = {
      id: `${params.kind}-${Date.now()}`,
      name: cleanName.slice(0, 60),
      description: params.description.trim().slice(0, 160),
      kind: params.kind,
      avatar_color: color,
      owner_id: params.user.id,
      my_role: "owner",
      member_count: 1,
      created_by: params.user.name,
      created_at: new Date().toISOString(),
    };
    const rooms = getLocalRoomsAll();
    writeLocalJson(STORAGE_KEYS.localRooms, [...rooms, newRoom]);
    const members = getLocalMembersMap();
    members[newRoom.id] = [params.user.id];
    writeLocalJson(STORAGE_KEYS.localMembers, members);
    broadcastLocalChange({ type: "room", room: newRoom });
    return { room: newRoom };
  }

  const { data, error } = await client.rpc("tinigramm_create_room", {
    p_session_token: getSavedSessionToken(),
    p_kind: params.kind,
    p_name: cleanName,
    p_description: params.description.trim(),
    p_color: color,
  });

  if (error) return { error: error.message };
  return { room: (data as { room: ChatRoom }).room };
}

export async function joinRoom(roomId: string): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    const current = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    if (!current) return { error: "Tizimga kiring." };
    const rooms = getLocalRoomsAll();
    const target = rooms.find((r) => r.id === roomId && r.kind !== "dm");
    if (!target) return { error: "Guruh yoki kanal topilmadi." };
    const members = getLocalMembersMap();
    const set = new Set(members[roomId] ?? []);
    set.add(current.id);
    members[roomId] = [...set];
    writeLocalJson(STORAGE_KEYS.localMembers, members);
    return {};
  }

  const { error } = await client.rpc("tinigramm_join_room", {
    p_session_token: getSavedSessionToken(),
    p_room_id: roomId,
  });
  return error ? { error: error.message } : {};
}

export async function leaveRoom(roomId: string): Promise<{ error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    const current = readLocalJson<ChatUser | null>(STORAGE_KEYS.localSessionUser, null);
    if (!current) return {};
    const members = getLocalMembersMap();
    members[roomId] = (members[roomId] ?? []).filter((id) => id !== current.id);
    writeLocalJson(STORAGE_KEYS.localMembers, members);
    return {};
  }

  const { error } = await client.rpc("tinigramm_leave_room", {
    p_session_token: getSavedSessionToken(),
    p_room_id: roomId,
  });
  return error ? { error: error.message } : {};
}

export async function addMemberToRoom(
  roomId: string,
  query: string,
): Promise<{ addedUser?: { id: string; name: string; username?: string | null }; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    const found = await findUserByQuery(query);
    if (found.error) return { error: found.error };
    if (!found.user) return { error: "Foydalanuvchi topilmadi." };
    const members = getLocalMembersMap();
    const set = new Set(members[roomId] ?? []);
    set.add(found.user.id);
    members[roomId] = [...set];
    writeLocalJson(STORAGE_KEYS.localMembers, members);
    return { addedUser: found.user };
  }

  const { data, error } = await client.rpc("tinigramm_add_room_member", {
    p_session_token: getSavedSessionToken(),
    p_room_id: roomId,
    p_query: query.trim(),
  });

  if (error) return { error: error.message };
  return {
    addedUser: (
      data as { added_user: { id: string; name: string; username?: string | null } }
    ).added_user,
  };
}

export async function fetchMessages(roomId: string): Promise<{
  messages: ChatMessage[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      messages: getLocalMessagesAll().filter((m) => m.room_id === roomId),
    };
  }

  const { data, error } = await client.rpc("tinigramm_get_messages", {
    p_session_token: getSavedSessionToken(),
    p_room_id: roomId,
  });

  if (error) {
    return { messages: [], error: error.message };
  }

  return { messages: (data as { messages?: ChatMessage[] }).messages ?? [] };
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
  if (!client) {
    const newMessage: ChatMessage = {
      id:
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `msg-${Date.now()}`,
      room_id: params.roomId,
      sender_id: params.user.id,
      sender_name: params.user.name,
      sender_color: params.user.color,
      sender_avatar: params.user.avatar_url ?? null,
      content: cleanContent,
      message_type: "text",
      audio_url: null,
      audio_duration: null,
      reply_to_id: params.replyTo?.id ?? null,
      reply_to_sender: params.replyTo?.sender_name ?? null,
      reply_to_content: params.replyTo
        ? params.replyTo.message_type === "voice"
          ? "🎤 Ovozli xabar"
          : params.replyTo.content.slice(0, 140)
        : null,
      created_at: new Date().toISOString(),
    };
    const all = getLocalMessagesAll();
    writeLocalJson(STORAGE_KEYS.localMessages, [...all, newMessage]);
    broadcastLocalChange({ type: "message", message: newMessage });
    return { message: newMessage };
  }

  const { data, error } = await client.rpc("tinigramm_send_message", {
    p_session_token: getSavedSessionToken(),
    p_room_id: params.roomId,
    p_content: cleanContent,
    p_message_type: "text",
    p_audio_url: null,
    p_audio_duration: null,
    p_reply_to_id: params.replyTo?.id ?? null,
  });

  if (error) return { error: error.message };
  return { message: (data as { message: ChatMessage }).message };
}

export async function sendVoiceMessage(params: {
  roomId: string;
  user: ChatUser;
  audioBlob: Blob;
  durationSec: number;
  mimeType: string;
  replyTo?: ChatMessage | null;
}): Promise<{ message?: ChatMessage; error?: string }> {
  if (params.audioBlob.size === 0) {
    return { error: "Ovozli xabar bo'sh bo'lib qoldi." };
  }

  const duration = Math.max(1, Math.min(600, Math.round(params.durationSec)));
  const cleanMime = params.mimeType.split(";")[0].trim() || "audio/webm";
  const client = getSupabaseClient();

  if (!client) {
    try {
      const dataUrl = await blobToDataUrl(params.audioBlob);
      const newMessage: ChatMessage = {
        id:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `voice-${Date.now()}`,
        room_id: params.roomId,
        sender_id: params.user.id,
        sender_name: params.user.name,
        sender_color: params.user.color,
        sender_avatar: params.user.avatar_url ?? null,
        content: "Ovozli xabar",
        message_type: "voice",
        audio_url: dataUrl,
        audio_duration: duration,
        reply_to_id: params.replyTo?.id ?? null,
        reply_to_sender: params.replyTo?.sender_name ?? null,
        reply_to_content: params.replyTo
          ? params.replyTo.message_type === "voice"
            ? "🎤 Ovozli xabar"
            : params.replyTo.content.slice(0, 140)
          : null,
        created_at: new Date().toISOString(),
      };
      const all = getLocalMessagesAll();
      writeLocalJson(STORAGE_KEYS.localMessages, [...all, newMessage]);
      broadcastLocalChange({ type: "message", message: newMessage });
      return { message: newMessage };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "Ovozli xabarni saqlab bo'lmadi.",
      };
    }
  }

  const ext = getAudioExtension(cleanMime);
  const uniqueId =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filePath = `${params.roomId}/${Date.now()}-${uniqueId}.${ext}`;

  const { error: uploadError } = await client.storage
    .from("voice-messages")
    .upload(filePath, params.audioBlob, {
      contentType: cleanMime,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    return { error: `Ovozli xabar yuklanmadi: ${uploadError.message}` };
  }

  const { data: urlData } = client.storage
    .from("voice-messages")
    .getPublicUrl(filePath);

  const { data, error } = await client.rpc("tinigramm_send_message", {
    p_session_token: getSavedSessionToken(),
    p_room_id: params.roomId,
    p_content: "Ovozli xabar",
    p_message_type: "voice",
    p_audio_url: urlData.publicUrl,
    p_audio_duration: duration,
    p_reply_to_id: params.replyTo?.id ?? null,
  });

  if (error) return { error: error.message };
  return { message: (data as { message: ChatMessage }).message };
}

export async function deleteMessage(params: {
  messageId: string;
  senderId: string;
}): Promise<{ roomId?: string; error?: string }> {
  const client = getSupabaseClient();
  if (!client) {
    const all = getLocalMessagesAll();
    const target = all.find(
      (m) => m.id === params.messageId && m.sender_id === params.senderId,
    );
    if (!target) {
      return { error: "Faqat o'zingiz yozgan xabarni o'chirishingiz mumkin." };
    }
    const next = all.filter((m) => m.id !== params.messageId);
    writeLocalJson(STORAGE_KEYS.localMessages, next);
    broadcastLocalChange({
      type: "delete",
      messageId: params.messageId,
      roomId: target.room_id,
    });
    return { roomId: target.room_id };
  }

  const { data, error } = await client.rpc("tinigramm_delete_message", {
    p_session_token: getSavedSessionToken(),
    p_message_id: params.messageId,
  });

  if (error) return { error: error.message };
  return { roomId: (data as { room_id: string }).room_id };
}
