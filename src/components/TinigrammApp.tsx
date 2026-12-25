"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  ArrowLeft,
  CheckCheck,
  Database,
  Edit3,
  Globe,
  Info,
  Megaphone,
  MessageSquarePlus,
  Mic,
  Moon,
  Reply,
  Search,
  Send,
  Smile,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { Avatar } from "@/components/Avatar";
import { ContactsModal } from "@/components/ContactsModal";
import { EmojiPicker } from "@/components/EmojiPicker";
import { NewRoomModal } from "@/components/NewRoomModal";
import { ProfileModal } from "@/components/ProfileModal";
import { RoomInfoModal } from "@/components/RoomInfoModal";
import { SupabaseModal } from "@/components/SupabaseModal";
import { VoiceMessagePlayer } from "@/components/VoiceMessagePlayer";
import { STORAGE_KEYS, formatDuration, formatTime } from "@/lib/constants";
import {
  createGroupOrChannel,
  deleteMessage,
  fetchMessages,
  fetchMyChats,
  joinRoom,
  leaveRoom,
  restoreSession,
  sendMessage,
  sendVoiceMessage,
} from "@/lib/chat-service";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  ChatMessage,
  ChatPeer,
  ChatRoom,
  ChatUser,
  ConnectionMode,
} from "@/types/chat";

function formatDateHeading(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((today.getTime() - msgDay.getTime()) / 86400000);
  if (diffDays === 0) return "Bugun";
  if (diffDays === 1) return "Kecha";
  return date.toLocaleDateString("uz-UZ", {
    day: "numeric",
    month: "long",
  });
}

export function TinigrammApp() {
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<ChatUser | null>(null);
  const [mode, setMode] = useState<ConnectionMode>("local");
  const [isDark, setIsDark] = useState(true);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [contacts, setContacts] = useState<ChatPeer[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string>("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingLevels, setRecordingLevels] = useState<number[]>(() =>
    Array.from({ length: 18 }, () => 18),
  );
  const [uploadingVoice, setUploadingVoice] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [statusError, setStatusError] = useState<string>("");
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showContactsModal, setShowContactsModal] = useState(false);
  const [showNewRoomModal, setShowNewRoomModal] = useState(false);
  const [showRoomInfoModal, setShowRoomInfoModal] = useState(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingStartRef = useRef<number>(0);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const shouldSendRecordingRef = useRef<boolean>(false);

  const isEnvConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim(),
  );

  // Restore theme & authenticated session
  useEffect(() => {
    let cancelled = false;
    try {
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "light") setIsDark(false);
    } catch {
      // Ignore
    }

    void restoreSession().then((res) => {
      if (cancelled) return;
      setMode(res.mode);
      setUser(res.user);
      if (res.schemaOutdated) {
        setStatusError("Supabase SQL skriptini yangilash kerak — pastdagi DB tugmasidan nusxalang.");
      }
      setHydrated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [configVersion]);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEYS.theme, next ? "dark" : "light");
      } catch {
        // Ignore
      }
      return next;
    });
  };

  const loadChats = useCallback(async () => {
    if (!user) return;
    const res = await fetchMyChats(user);
    if (res.error) {
      setStatusError(res.error);
      return;
    }
    setRooms(res.rooms);
    setContacts(res.contacts);
    setActiveRoomId((prev) => {
      if (prev && res.rooms.some((r) => r.id === prev)) return prev;
      return res.rooms[0]?.id ?? "";
    });
  }, [user]);

  // Handle ?join=<roomId> invite link automatically after login
  useEffect(() => {
    if (!hydrated || !user) return;
    const params = new URLSearchParams(window.location.search);
    const joinId = params.get("join")?.trim();
    if (joinId) {
      window.history.replaceState({}, "", window.location.pathname);
      void joinRoom(joinId).then(async (res) => {
        if (res.error) setStatusError(res.error);
        await loadChats();
        if (!res.error) {
          setActiveRoomId(joinId);
          setMobileChatOpen(true);
        }
      });
      return;
    }
    void loadChats();
  }, [hydrated, user, configVersion, loadChats]);

  // Load messages for active room
  useEffect(() => {
    if (!hydrated || !user || !activeRoomId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMessages(true);
    setReplyTo(null);

    void fetchMessages(activeRoomId).then((res) => {
      if (cancelled) return;
      setMessages(res.messages);
      if (res.error) setStatusError(res.error);
      setLoadingMessages(false);
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated, user, activeRoomId, configVersion]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeRoomId]);

  // User-level Realtime notifications (when someone starts a DM or adds you to a group/channel)
  useEffect(() => {
    if (!hydrated || !user || mode !== "supabase") return;
    const client = getSupabaseClient();
    if (!client) return;

    const userChannel = client
      .channel(`tinigramm-user-${user.id}`)
      .on("broadcast", { event: "room_added" }, () => {
        void loadChats();
      })
      .subscribe();

    return () => {
      void client.removeChannel(userChannel);
    };
  }, [hydrated, user, mode, loadChats]);

  // Active room Realtime Broadcast + Presence (or Local BroadcastChannel)
  useEffect(() => {
    if (!hydrated || !user || !activeRoomId) return;

    const client = getSupabaseClient();
    if (!client || mode !== "supabase") {
      if (typeof BroadcastChannel === "undefined") return;
      const bc = new BroadcastChannel("tinigramm-local-sync");
      bc.onmessage = (event: MessageEvent) => {
        const payload = event.data as
          | { type: "message"; message: ChatMessage }
          | { type: "delete"; messageId: string; roomId: string }
          | { type: "room"; room: ChatRoom };
        if (payload.type === "room") {
          void loadChats();
        } else if (payload.type === "delete") {
          setMessages((prev) => prev.filter((m) => m.id !== payload.messageId));
          void loadChats();
        } else if (payload.type === "message") {
          void loadChats();
          if (payload.message.room_id === activeRoomId) {
            setMessages((prev) =>
              prev.some((m) => m.id === payload.message.id)
                ? prev
                : [...prev, payload.message],
            );
          }
        }
      };
      return () => bc.close();
    }

    const channel = client
      .channel(`tinigramm-room-${activeRoomId}`, {
        config: {
          broadcast: { self: false },
          presence: { key: user.id },
        },
      })
      .on("broadcast", { event: "message_created" }, ({ payload }) => {
        const newMsg = (payload as { message?: ChatMessage })?.message;
        if (!newMsg) return;
        setRooms((prev) =>
          prev.map((r) =>
            r.id === newMsg.room_id ? { ...r, last_message: newMsg } : r,
          ),
        );
        if (newMsg.room_id === activeRoomId) {
          setMessages((prev) =>
            prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg],
          );
        }
      })
      .on("broadcast", { event: "message_deleted" }, ({ payload }) => {
        const deletedId = (payload as { messageId?: string })?.messageId;
        if (!deletedId) return;
        setMessages((prev) => prev.filter((m) => m.id !== deletedId));
        setReplyTo((prev) => (prev?.id === deletedId ? null : prev));
        void loadChats();
      })
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        setOnlineCount(Math.max(1, Object.keys(state).length));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await channel.track({ name: user.name, room: activeRoomId });
        }
      });

    roomChannelRef.current = channel;
    return () => {
      roomChannelRef.current = null;
      void client.removeChannel(channel);
    };
  }, [hydrated, user, mode, activeRoomId, loadChats]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId],
  );

  const canWriteInActiveRoom = useMemo(() => {
    if (!activeRoom) return false;
    if (activeRoom.kind !== "channel") return true;
    return activeRoom.my_role === "owner" || activeRoom.my_role === "admin";
  }, [activeRoom]);

  const isInUmumiy = useMemo(
    () => rooms.some((r) => r.id === "umumiy"),
    [rooms],
  );

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q),
    );
  }, [rooms, searchQuery]);

  const notifyUserRoomAdded = async (targetUserId: string, roomId: string) => {
    const client = getSupabaseClient();
    if (!client || mode !== "supabase") return;
    const ch = client.channel(`tinigramm-user-${targetUserId}`);
    await ch.httpSend("room_added", { roomId });
    await client.removeChannel(ch);
  };

  const broadcastMessageCreated = async (msg: ChatMessage) => {
    if (mode !== "supabase" || !roomChannelRef.current) return;
    await roomChannelRef.current.send({
      type: "broadcast",
      event: "message_created",
      payload: { message: msg },
    });
  };

  const broadcastMessageDeleted = async (messageId: string) => {
    if (mode !== "supabase" || !roomChannelRef.current) return;
    await roomChannelRef.current.send({
      type: "broadcast",
      event: "message_deleted",
      payload: { messageId },
    });
  };

  const handleSend = async () => {
    if (!user || !activeRoom || sending || !canWriteInActiveRoom) return;
    const text = draft.trim();
    if (!text) return;

    setSending(true);
    setDraft("");
    setShowEmojiPicker(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    const res = await sendMessage({
      roomId: activeRoom.id,
      user,
      content: text,
      replyTo,
    });

    setReplyTo(null);
    setSending(false);

    if (res.error) {
      setStatusError(res.error);
      setDraft(text);
      return;
    }

    if (res.message) {
      const sent = res.message;
      setMessages((prev) =>
        prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
      );
      setRooms((prev) =>
        prev.map((r) =>
          r.id === sent.room_id ? { ...r, last_message: sent } : r,
        ),
      );
      void broadcastMessageCreated(sent);
    }
  };

  const handleDeleteMessage = async (msg: ChatMessage) => {
    const isOwnerOfRoom =
      activeRoom?.my_role === "owner" || activeRoom?.my_role === "admin";
    if (!user || (msg.sender_id !== user.id && !isOwnerOfRoom) || deletingId) {
      return;
    }
    if (confirmDeleteId !== msg.id) {
      setConfirmDeleteId(msg.id);
      return;
    }

    setConfirmDeleteId(null);
    setDeletingId(msg.id);
    const res = await deleteMessage({
      messageId: msg.id,
      senderId: user.id,
    });
    setDeletingId(null);

    if (res.error) {
      setStatusError(res.error);
      return;
    }

    setMessages((prev) => prev.filter((m) => m.id !== msg.id));
    setReplyTo((prev) => (prev?.id === msg.id ? null : prev));
    void broadcastMessageDeleted(msg.id);
    void loadChats();
  };

  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = setTimeout(() => setConfirmDeleteId(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDeleteId]);

  const handleCreateRoom = async (
    kind: "group" | "channel",
    name: string,
    description: string,
  ) => {
    if (!user) return;
    const res = await createGroupOrChannel({ kind, name, description, user });
    if (res.error || !res.room) {
      throw new Error(res.error || "Yaratishda xatolik.");
    }
    await loadChats();
    setActiveRoomId(res.room.id);
    setMobileChatOpen(true);
  };

  const handleJoinRoom = async (roomId: string) => {
    const res = await joinRoom(roomId);
    if (res.error) throw new Error(res.error);
    await loadChats();
    setActiveRoomId(roomId);
    setMobileChatOpen(true);
  };

  const handleLeaveRoom = async (roomId: string) => {
    const res = await leaveRoom(roomId);
    if (res.error) {
      setStatusError(res.error);
      return;
    }
    const nextRooms = rooms.filter((r) => r.id !== roomId);
    setRooms(nextRooms);
    if (activeRoomId === roomId) {
      setActiveRoomId(nextRooms[0]?.id ?? "");
      setMobileChatOpen(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const cleanupRecordingResources = useCallback(() => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (meterFrameRef.current !== null) {
      cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (audioContextRef.current) {
      void audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      shouldSendRecordingRef.current = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      cleanupRecordingResources();
    };
  }, [cleanupRecordingResources]);

  const finishAndSendRecording = useCallback(() => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === "inactive") {
      return;
    }
    shouldSendRecordingRef.current = true;
    mediaRecorderRef.current.stop();
  }, []);

  const cancelRecording = useCallback(() => {
    shouldSendRecordingRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingResources();
      setIsRecording(false);
      setRecordingSeconds(0);
    }
  }, [cleanupRecordingResources]);

  const startRecording = async () => {
    if (!user || !activeRoom || !canWriteInActiveRoom || isRecording || uploadingVoice) {
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setStatusError(
        "Brauzeringizda ovoz yozish qo'llab-quvvatlanmaydi (HTTPS ulanish kerak bo'lishi mumkin).",
      );
      return;
    }

    try {
      setStatusError("");
      setShowEmojiPicker(false);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          audioContextRef.current = ctx;

          const data = new Uint8Array(analyser.frequencyBinCount);
          let lastSample = 0;
          const updateMeter = (now: number) => {
            if (now - lastSample >= 70) {
              lastSample = now;
              analyser.getByteFrequencyData(data);
              const avg =
                data.slice(0, 12).reduce((sum, val) => sum + val, 0) / 12;
              const normalized = Math.min(100, Math.max(16, Math.round((avg / 140) * 100)));
              setRecordingLevels((prev) => [...prev.slice(1), normalized]);
            }
            meterFrameRef.current = requestAnimationFrame(updateMeter);
          };
          meterFrameRef.current = requestAnimationFrame(updateMeter);
        }
      } catch {
        // Ignore visualizer failure
      }

      const preferredTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];
      const chosenMime = preferredTypes.find(
        (type) =>
          typeof MediaRecorder.isTypeSupported === "function" &&
          MediaRecorder.isTypeSupported(type),
      );

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      shouldSendRecordingRef.current = false;
      recordingStartRef.current = Date.now();
      setRecordingSeconds(0);
      setRecordingLevels(Array.from({ length: 18 }, () => 18));
      setIsRecording(true);

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const shouldSend = shouldSendRecordingRef.current;
        const chunks = [...audioChunksRef.current];
        const mimeType = recorder.mimeType || chosenMime || "audio/webm";
        const elapsedSec = Math.max(
          1,
          Math.round((Date.now() - recordingStartRef.current) / 1000),
        );

        cleanupRecordingResources();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (!shouldSend || chunks.length === 0) return;

        const audioBlob = new Blob(chunks, { type: mimeType });
        setUploadingVoice(true);
        const targetReply = replyTo;
        setReplyTo(null);

        const res = await sendVoiceMessage({
          roomId: activeRoom.id,
          user,
          audioBlob,
          durationSec: elapsedSec,
          mimeType,
          replyTo: targetReply,
        });

        setUploadingVoice(false);

        if (res.error) {
          setStatusError(res.error);
          return;
        }

        if (res.message) {
          const sent = res.message;
          setMessages((prev) =>
            prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
          );
          setRooms((prev) =>
            prev.map((r) =>
              r.id === sent.room_id ? { ...r, last_message: sent } : r,
            ),
          );
          void broadcastMessageCreated(sent);
        }
      };

      recorder.start();
      recordingTimerRef.current = setInterval(() => {
        const secs = Math.floor((Date.now() - recordingStartRef.current) / 1000);
        setRecordingSeconds(secs);
        if (secs >= 300) {
          finishAndSendRecording();
        }
      }, 250);
    } catch {
      cleanupRecordingResources();
      setIsRecording(false);
      setStatusError(
        "Mikrofonga ruxsat berilmadi. Brauzer manzili yonidagi mikrofon ruxsatini yoqing.",
      );
    }
  };

  if (!hydrated) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#0e1621] text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-full bg-[#3390ec]">
            <Send className="h-6 w-6" />
          </div>
          <p className="text-sm text-slate-400">Tinigramm yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex h-screen w-full overflow-hidden ${
        isDark ? "bg-[#0e1621] text-white" : "bg-[#f4f6f9] text-slate-900"
      }`}
    >
      {/* Left Sidebar (Chats List) */}
      <aside
        className={`flex h-full w-full flex-col border-r md:w-[340px] md:shrink-0 ${
          mobileChatOpen ? "hidden md:flex" : "flex"
        } ${
          isDark
            ? "border-[#0b111a] bg-[#17212b]"
            : "border-slate-200 bg-white"
        }`}
      >
        {/* Sidebar Top Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 pt-3.5 pb-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#3390ec] text-white shadow">
              <Send className="h-4 w-4 -translate-x-0.5 translate-y-0.5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight tracking-tight">
                Tinigramm
              </h1>
              <button
                type="button"
                onClick={() => setShowSupabaseModal(true)}
                className="flex items-center gap-1 text-[11px] font-medium hover:underline"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    mode === "supabase" ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                <span className={mode === "supabase" ? "text-emerald-400" : "text-amber-400"}>
                  {mode === "supabase" ? "Supabase Realtime" : "Lokal rejim • Ulash"}
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowContactsModal(true)}
              title="Kontaktlar va shaxsiy chat"
              className="rounded-full bg-[#3390ec]/15 p-2 text-[#5ca8f6] transition hover:bg-[#3390ec]/25"
            >
              <UserPlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowNewRoomModal(true)}
              title="Yangi guruh yoki kanal"
              className="rounded-full bg-[#3390ec]/15 p-2 text-[#5ca8f6] transition hover:bg-[#3390ec]/25"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? "Yorug' rejim" : "Tungi rejim"}
              className={`rounded-full p-2 transition ${
                isDark ? "text-slate-300 hover:bg-[#242f3d]" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowSupabaseModal(true)}
              title="Supabase sozlamalari"
              className={`rounded-full p-2 transition ${
                isDark ? "text-slate-300 hover:bg-[#242f3d]" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Database className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="px-3.5 pb-2.5">
          <div
            className={`flex items-center gap-2 rounded-full px-3.5 py-2 ${
              isDark ? "bg-[#242f3d] text-white" : "bg-slate-100 text-slate-900"
            }`}
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Chatlarni qidirish..."
              className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Room List */}
        <div className="flex-1 overflow-y-auto px-2 pb-2">
          {filteredRooms.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-400">
              <p className="mb-3">Hozircha chatlar yo&apos;q.</p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setShowContactsModal(true)}
                  className="rounded-xl bg-[#3390ec] px-3 py-2 text-xs font-semibold text-white"
                >
                  Kontakt qo&apos;shish
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewRoomModal(true)}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    isDark ? "bg-[#242f3d] text-slate-200" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  Guruh yoki Kanal ochish
                </button>
              </div>
            </div>
          ) : (
            filteredRooms.map((room) => {
              const active = room.id === activeRoom?.id;
              const lastMsg = room.last_message;
              return (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => {
                    setActiveRoomId(room.id);
                    setMobileChatOpen(true);
                  }}
                  className={`mb-0.5 flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                    active
                      ? isDark
                        ? "bg-[#2b5278] text-white"
                        : "bg-[#3390ec] text-white"
                      : isDark
                        ? "hover:bg-[#202b36]"
                        : "hover:bg-slate-100"
                  }`}
                >
                  <Avatar
                    name={room.name}
                    color={room.avatar_color}
                    avatarUrl={room.avatar_url}
                    size="lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
                        {room.kind === "channel" && (
                          <Megaphone className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        )}
                        {room.kind === "group" && (
                          <Users className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        )}
                        {room.kind === "general" && (
                          <Globe className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        )}
                        <span className="truncate">{room.name}</span>
                      </span>
                      {lastMsg && (
                        <span
                          className={`shrink-0 text-[11px] ${
                            active
                              ? "text-white/80"
                              : isDark
                                ? "text-slate-400"
                                : "text-slate-500"
                          }`}
                        >
                          {formatTime(lastMsg.created_at)}
                        </span>
                      )}
                    </div>
                    <p
                      className={`mt-0.5 truncate text-xs ${
                        active
                          ? "text-white/85"
                          : isDark
                            ? "text-slate-400"
                            : "text-slate-500"
                      }`}
                    >
                      {lastMsg
                        ? `${lastMsg.sender_name}: ${
                            lastMsg.message_type === "voice"
                              ? "🎤 Ovozli xabar"
                              : lastMsg.content
                          }`
                        : room.description || "Yangi xabarlar yo'q"}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Bottom Current User Bar */}
        {user && (
          <div
            className={`flex items-center justify-between border-t px-3.5 py-2.5 ${
              isDark ? "border-[#0b111a] bg-[#141d26]" : "border-slate-200 bg-slate-50"
            }`}
          >
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <Avatar
                name={user.name}
                color={user.color}
                avatarUrl={user.avatar_url}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className={`truncate text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  {user.username ? `@${user.username}` : user.phone}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              title="Profil va sozlamalar"
              className={`rounded-lg p-2 transition ${
                isDark ? "text-slate-400 hover:bg-[#242f3d] hover:text-white" : "text-slate-500 hover:bg-slate-200"
              }`}
            >
              <Edit3 className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>

      {/* Main Chat Window */}
      <main
        className={`flex h-full flex-1 flex-col ${
          mobileChatOpen ? "flex" : "hidden md:flex"
        }`}
      >
        {/* Chat Top Bar */}
        <header
          className={`flex h-14 shrink-0 items-center justify-between border-b px-4 ${
            isDark
              ? "border-[#0b111a] bg-[#17212b]"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileChatOpen(false)}
              className={`rounded-full p-1.5 md:hidden ${
                isDark ? "hover:bg-[#242f3d]" : "hover:bg-slate-100"
              }`}
              aria-label="Orqaga"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            {activeRoom && (
              <button
                type="button"
                onClick={() => setShowRoomInfoModal(true)}
                className="flex min-w-0 items-center gap-3 text-left"
              >
                <Avatar
                  name={activeRoom.name}
                  color={activeRoom.avatar_color}
                  avatarUrl={activeRoom.avatar_url}
                  size="md"
                />
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold">
                    {activeRoom.name}
                  </h2>
                  <p className={`truncate text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {activeRoom.kind === "channel"
                      ? `Kanal • ${activeRoom.member_count ?? 1} ta obunachi`
                      : activeRoom.kind === "dm"
                        ? activeRoom.description || "Shaxsiy chat"
                        : mode === "supabase"
                          ? `${onlineCount} ta onlayn • ${activeRoom.member_count ?? 1} ta a'zo`
                          : activeRoom.description || "Guruh"}
                  </p>
                </div>
              </button>
            )}
          </div>

          {activeRoom && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRoomInfoModal(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                  isDark
                    ? "bg-[#242f3d] text-slate-200 hover:bg-[#2d3b4c]"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Info className="h-3.5 w-3.5" />
                <span>Ma&apos;lumot / Chiqish</span>
              </button>
            </div>
          )}
        </header>

        {/* Optional Status Warning */}
        {statusError && (
          <div className="flex items-center justify-between bg-rose-500/15 px-4 py-2 text-xs text-rose-300">
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError("")}
              className="ml-2 rounded p-0.5 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Messages Feed */}
        <div
          className={`flex-1 overflow-y-auto px-3 py-4 sm:px-6 ${
            isDark ? "tg-wallpaper-dark" : "tg-wallpaper-light"
          }`}
        >
          {!activeRoom ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="max-w-sm rounded-2xl bg-black/30 p-6 text-slate-200 backdrop-blur-sm">
                <p className="text-sm font-semibold">Chat tanlanmagan</p>
                <p className="mt-1.5 text-xs text-slate-400">
                  Do&apos;stingiz bilan shaxsiy chat boshlang yoki yangi guruh/kanal yarating.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowContactsModal(true)}
                    className="rounded-xl bg-[#3390ec] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Kontaktlar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewRoomModal(true)}
                    className="rounded-xl bg-[#242f3d] px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Guruh / Kanal
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
              {loadingMessages ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Xabarlar yuklanmoqda...
                </div>
              ) : messages.length === 0 ? (
                <div className="my-12 self-center rounded-2xl bg-black/25 px-5 py-3 text-center text-xs text-slate-300 backdrop-blur-sm">
                  Bu chatda hali xabar yo&apos;q. Birinchi bo&apos;lib yozing!
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isMine = user ? msg.sender_id === user.id : false;
                  const canDelete =
                    isMine ||
                    activeRoom.my_role === "owner" ||
                    activeRoom.my_role === "admin";
                  const prev = idx > 0 ? messages[idx - 1] : null;
                  const currentDay = formatDateHeading(msg.created_at);
                  const prevDay = prev ? formatDateHeading(prev.created_at) : "";
                  const showDate = currentDay !== prevDay;
                  const showAuthor =
                    !isMine && (!prev || prev.sender_id !== msg.sender_id || showDate);

                  return (
                    <React.Fragment key={msg.id}>
                      {showDate && currentDay && (
                        <div className="my-2 self-center rounded-full bg-black/30 px-3 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
                          {currentDay}
                        </div>
                      )}

                      <div
                        className={`group flex items-end gap-1.5 ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        {!isMine && (
                          <div className="w-8 shrink-0">
                            {showAuthor && (
                              <Avatar
                                name={msg.sender_name}
                                color={msg.sender_color}
                                avatarUrl={msg.sender_avatar}
                                size="sm"
                              />
                            )}
                          </div>
                        )}

                        {isMine && (
                          <div className="mb-1 flex items-center gap-1 opacity-75 transition sm:opacity-0 sm:group-hover:opacity-100">
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMessage(msg)}
                                disabled={deletingId === msg.id}
                                title={
                                  confirmDeleteId === msg.id
                                    ? "O'chirishni tasdiqlash"
                                    : "Xabarni o'chirish"
                                }
                                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition ${
                                  confirmDeleteId === msg.id
                                    ? "bg-rose-500 text-white shadow-sm"
                                    : "text-slate-400 hover:bg-black/25 hover:text-rose-400"
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {confirmDeleteId === msg.id && <span>O&apos;chirish</span>}
                              </button>
                            )}
                            {canWriteInActiveRoom && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyTo(msg);
                                  textareaRef.current?.focus();
                                }}
                                title="Javob yozish"
                                className="rounded-full p-1.5 text-slate-400 transition hover:bg-black/25 hover:text-white"
                              >
                                <Reply className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}

                        <div
                          className={`relative max-w-[78%] rounded-2xl px-3.5 py-2 shadow-sm sm:max-w-[68%] ${
                            isMine
                              ? isDark
                                ? "rounded-br-sm bg-[#2b5278] text-white"
                                : "rounded-br-sm bg-[#effdde] text-slate-900"
                              : isDark
                                ? "rounded-bl-sm bg-[#182533] text-white"
                                : "rounded-bl-sm bg-white text-slate-900"
                          }`}
                        >
                          {showAuthor && (
                            <p
                              className="mb-0.5 text-xs font-semibold"
                              style={{ color: msg.sender_color }}
                            >
                              {msg.sender_name}
                            </p>
                          )}

                          {msg.reply_to_content && (
                            <div
                              className={`mb-1.5 rounded-lg border-l-2 px-2.5 py-1 text-xs ${
                                isMine
                                  ? isDark
                                    ? "border-[#64b5f6] bg-black/20"
                                    : "border-[#4fae4e] bg-emerald-500/10"
                                  : isDark
                                    ? "border-[#3390ec] bg-black/20"
                                    : "border-[#3390ec] bg-slate-100"
                              }`}
                            >
                              <p className="font-semibold text-[#64b5f6]">
                                {msg.reply_to_sender || "Javob"}
                              </p>
                              <p className="truncate opacity-80">{msg.reply_to_content}</p>
                            </div>
                          )}

                          {msg.message_type === "voice" && msg.audio_url ? (
                            <VoiceMessagePlayer
                              messageId={msg.id}
                              audioUrl={msg.audio_url}
                              durationSec={msg.audio_duration ?? 1}
                              isMine={isMine}
                              isDark={isDark}
                            />
                          ) : (
                            <p className="whitespace-pre-wrap break-words text-[14px] leading-relaxed">
                              {msg.content}
                            </p>
                          )}

                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                              isMine
                                ? isDark
                                  ? "text-blue-200/75"
                                  : "text-emerald-700/75"
                                : isDark
                                  ? "text-slate-400"
                                  : "text-slate-400"
                            }`}
                          >
                            <span>{formatTime(msg.created_at)}</span>
                            {isMine && <CheckCheck className="h-3.5 w-3.5" />}
                          </div>
                        </div>

                        {!isMine && (
                          <div className="mb-1 flex items-center gap-1 opacity-75 transition sm:opacity-0 sm:group-hover:opacity-100">
                            {canWriteInActiveRoom && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyTo(msg);
                                  textareaRef.current?.focus();
                                }}
                                title="Javob yozish"
                                className="rounded-full p-1.5 text-slate-400 transition hover:bg-black/25 hover:text-white"
                              >
                                <Reply className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteMessage(msg)}
                                disabled={deletingId === msg.id}
                                className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition ${
                                  confirmDeleteId === msg.id
                                    ? "bg-rose-500 text-white shadow-sm"
                                    : "text-slate-400 hover:bg-black/25 hover:text-rose-400"
                                }`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {confirmDeleteId === msg.id && <span>O&apos;chirish</span>}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Message Composer */}
        {activeRoom && (
          <footer
            className={`shrink-0 border-t px-3 py-2.5 sm:px-5 ${
              isDark
                ? "border-[#0b111a] bg-[#17212b]"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="mx-auto max-w-3xl">
              {!canWriteInActiveRoom ? (
                <div className="flex items-center justify-between gap-3 py-1 text-xs text-slate-400">
                  <span className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-[#5ca8f6]" />
                    Bu kanal — faqat kanal egasi xabar yozishi mumkin
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleLeaveRoom(activeRoom.id)}
                    className="rounded-lg bg-rose-500/15 px-3 py-1.5 font-medium text-rose-400 hover:bg-rose-500/25"
                  >
                    Kanaldan chiqish
                  </button>
                </div>
              ) : (
                <>
                  {replyTo && (
                    <div
                      className={`mb-2 flex items-center justify-between rounded-xl border-l-4 border-[#3390ec] px-3 py-1.5 text-xs ${
                        isDark ? "bg-[#242f3d]" : "bg-slate-100"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#5ca8f6]">
                          {replyTo.sender_name}ga javob
                        </p>
                        <p className="truncate opacity-80">
                          {replyTo.message_type === "voice"
                            ? "🎤 Ovozli xabar"
                            : replyTo.content}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyTo(null)}
                        className="ml-2 rounded p-1 hover:bg-black/20"
                        aria-label="Bekor qilish"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  {isRecording ? (
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={cancelRecording}
                        title="Bekor qilish"
                        className={`flex h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition ${
                          isDark
                            ? "bg-[#242f3d] text-rose-400 hover:bg-[#2f3d4f]"
                            : "bg-slate-100 text-rose-600 hover:bg-slate-200"
                        }`}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Bekor</span>
                      </button>

                      <div className="flex flex-1 items-center justify-center gap-3 overflow-hidden">
                        <span className="h-3 w-3 shrink-0 animate-pulse rounded-full bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.8)]" />
                        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                          {formatDuration(recordingSeconds)}
                        </span>
                        <div className="flex h-7 items-center gap-[3px]" aria-hidden="true">
                          {recordingLevels.map((lvl, idx) => (
                            <span
                              key={idx}
                              style={{ height: `${lvl}%` }}
                              className="w-[3px] rounded-full bg-[#3390ec] transition-[height] duration-75"
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={finishAndSendRecording}
                        aria-label="Ovozli xabarni yuborish"
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3390ec] text-white shadow-md transition hover:bg-[#2b82d8]"
                      >
                        <Send className="h-5 w-5 -translate-x-0.5 translate-y-0.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="relative flex items-end gap-2">
                      {showEmojiPicker && (
                        <EmojiPicker
                          isDark={isDark}
                          onSelect={(emoji) => {
                            setDraft((prev) => prev + emoji);
                            textareaRef.current?.focus();
                          }}
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker((p) => !p)}
                        title="Emoji"
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                          showEmojiPicker
                            ? "bg-[#3390ec]/20 text-[#5ca8f6]"
                            : isDark
                              ? "text-slate-400 hover:bg-[#242f3d] hover:text-white"
                              : "text-slate-500 hover:bg-slate-100"
                        }`}
                      >
                        <Smile className="h-5 w-5" />
                      </button>

                      <textarea
                        ref={textareaRef}
                        rows={1}
                        value={draft}
                        onChange={(e) => {
                          setDraft(e.target.value);
                          e.target.style.height = "auto";
                          e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
                        }}
                        onKeyDown={handleKeyDown}
                        placeholder={
                          uploadingVoice
                            ? "Ovozli xabar yuklanmoqda..."
                            : "Xabar yozing..."
                        }
                        disabled={uploadingVoice}
                        className={`max-h-[140px] min-h-[44px] flex-1 resize-none rounded-2xl px-4 py-2.5 text-sm outline-none disabled:opacity-60 ${
                          isDark
                            ? "bg-[#242f3d] text-white placeholder:text-slate-400"
                            : "bg-slate-100 text-slate-900 placeholder:text-slate-400"
                        }`}
                      />

                      {draft.trim() ? (
                        <button
                          type="button"
                          onClick={() => void handleSend()}
                          disabled={sending || uploadingVoice || !user}
                          aria-label="Yuborish"
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3390ec] text-white shadow-md transition hover:bg-[#2b82d8] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Send className="h-5 w-5 -translate-x-0.5 translate-y-0.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void startRecording()}
                          disabled={uploadingVoice || !user}
                          title="Ovozli xabar yozish"
                          aria-label="Ovozli xabar yozish"
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-45 ${
                            uploadingVoice
                              ? "animate-pulse bg-[#3390ec] text-white"
                              : isDark
                                ? "bg-[#242f3d] text-slate-300 hover:bg-[#3390ec] hover:text-white"
                                : "bg-slate-100 text-slate-600 hover:bg-[#3390ec] hover:text-white"
                          }`}
                        >
                          <Mic className="h-5 w-5" />
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </footer>
        )}
      </main>

      {/* Modals */}
      {!user && (
        <AuthModal
          isDark={isDark}
          onSuccess={(authedUser) => setUser(authedUser)}
          onOpenSupabaseModal={() => setShowSupabaseModal(true)}
        />
      )}

      {user && showProfileModal && (
        <ProfileModal
          user={user}
          isDark={isDark}
          onUpdated={(updated) => setUser(updated)}
          onLoggedOut={() => {
            setUser(null);
            setRooms([]);
            setMessages([]);
            setActiveRoomId("");
            setMobileChatOpen(false);
          }}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {user && showContactsModal && (
        <ContactsModal
          contacts={contacts}
          isDark={isDark}
          onStartedChat={(room) => {
            void loadChats();
            setActiveRoomId(room.id);
            setMobileChatOpen(true);
            if (room.peer?.id) {
              void notifyUserRoomAdded(room.peer.id, room.id);
            }
          }}
          onClose={() => setShowContactsModal(false)}
        />
      )}

      {user && showNewRoomModal && (
        <NewRoomModal
          isDark={isDark}
          isInUmumiy={isInUmumiy}
          onCreate={handleCreateRoom}
          onJoinByCode={handleJoinRoom}
          onClose={() => setShowNewRoomModal(false)}
        />
      )}

      {user && showRoomInfoModal && activeRoom && (
        <RoomInfoModal
          room={activeRoom}
          isDark={isDark}
          onMemberAdded={(targetUserId) => {
            void loadChats();
            void notifyUserRoomAdded(targetUserId, activeRoom.id);
          }}
          onLeaveRoom={handleLeaveRoom}
          onClose={() => setShowRoomInfoModal(false)}
        />
      )}

      {showSupabaseModal && (
        <SupabaseModal
          isDark={isDark}
          isEnvConfigured={isEnvConfigured}
          onSaved={() => setConfigVersion((v) => v + 1)}
          onClose={() => setShowSupabaseModal(false)}
        />
      )}
    </div>
  );
}
