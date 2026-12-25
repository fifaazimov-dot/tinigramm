"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  CheckCheck,
  Database,
  Edit3,
  MessageSquarePlus,
  Mic,
  Moon,
  Reply,
  Search,
  Send,
  Smile,
  Sun,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { NewRoomModal } from "@/components/NewRoomModal";
import { SupabaseModal } from "@/components/SupabaseModal";
import { VoiceMessagePlayer } from "@/components/VoiceMessagePlayer";
import { WelcomeModal } from "@/components/WelcomeModal";
import {
  QUICK_EMOJIS,
  STORAGE_KEYS,
  formatDuration,
  formatTime,
  getInitials,
} from "@/lib/constants";
import {
  createRoom,
  deleteMessage,
  fetchMessages,
  fetchRooms,
  getLocalMessages,
  sendMessage,
  sendVoiceMessage,
} from "@/lib/chat-service";
import { getSupabaseClient } from "@/lib/supabase";
import type { ChatMessage, ChatRoom, ChatUser, ConnectionMode } from "@/types/chat";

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
  const [editingProfile, setEditingProfile] = useState(false);
  const [isDark, setIsDark] = useState(true);

  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string>("umumiy");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [lastMessageByRoom, setLastMessageByRoom] = useState<Record<string, ChatMessage>>({});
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

  const [mode, setMode] = useState<ConnectionMode>("local");
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [statusError, setStatusError] = useState<string>("");
  const [showNewRoomModal, setShowNewRoomModal] = useState(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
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

  // Hydrate saved user & theme from localStorage
  useEffect(() => {
    try {
      const savedUser = window.localStorage.getItem(STORAGE_KEYS.user);
      if (savedUser) {
        setUser(JSON.parse(savedUser) as ChatUser);
      }
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === "light") {
        setIsDark(false);
      }
    } catch {
      // Ignore storage errors
    }
    setHydrated(true);
  }, []);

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

  const handleSaveUser = (nextUser: ChatUser) => {
    setUser(nextUser);
    setEditingProfile(false);
    try {
      window.localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(nextUser));
    } catch {
      // Ignore
    }
  };

  const loadRooms = useCallback(async () => {
    const res = await fetchRooms();
    setRooms(res.rooms);
    setMode(res.mode);
    setStatusError(res.error ?? "");

    if (res.rooms.length > 0) {
      setActiveRoomId((prev) =>
        res.rooms.some((r) => r.id === prev) ? prev : res.rooms[0].id,
      );
    }

    if (res.mode === "local") {
      const allLocal = getLocalMessages();
      const map: Record<string, ChatMessage> = {};
      for (const msg of allLocal) {
        map[msg.room_id] = msg;
      }
      setLastMessageByRoom(map);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void loadRooms();
  }, [hydrated, configVersion, loadRooms]);

  // Load messages for active room
  useEffect(() => {
    if (!hydrated || !activeRoomId) return;
    let cancelled = false;
    setLoadingMessages(true);

    void fetchMessages(activeRoomId).then((res) => {
      if (cancelled) return;
      setMessages(res.messages);
      if (res.messages.length > 0) {
        const latest = res.messages[res.messages.length - 1];
        setLastMessageByRoom((prev) => ({ ...prev, [activeRoomId]: latest }));
      }
      if (res.error) setStatusError(res.error);
      setLoadingMessages(false);
    });

    return () => {
      cancelled = true;
    };
  }, [hydrated, activeRoomId, mode, configVersion]);

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeRoomId]);

  // Realtime subscription (Supabase or BroadcastChannel)
  useEffect(() => {
    if (!hydrated) return;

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
          setRooms((prev) =>
            prev.some((r) => r.id === payload.room.id) ? prev : [...prev, payload.room],
          );
        } else if (payload.type === "delete") {
          setMessages((prev) => {
            const next = prev.filter((m) => m.id !== payload.messageId);
            if (payload.roomId === activeRoomId) {
              setLastMessageByRoom((last) => {
                if (last[payload.roomId]?.id !== payload.messageId) return last;
                const updated = { ...last };
                const latest = next[next.length - 1];
                if (latest) updated[payload.roomId] = latest;
                else delete updated[payload.roomId];
                return updated;
              });
            }
            return next;
          });
        } else if (payload.type === "message") {
          setLastMessageByRoom((prev) => ({
            ...prev,
            [payload.message.room_id]: payload.message,
          }));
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
          presence: { key: user?.id || "anon" },
        },
      })
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const newMsg = payload.new as ChatMessage;
          setLastMessageByRoom((prev) => ({ ...prev, [newMsg.room_id]: newMsg }));
          if (newMsg.room_id === activeRoomId) {
            setMessages((prev) =>
              prev.some((m) => m.id === newMsg.id) ? prev : [...prev, newMsg],
            );
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (payload) => {
          const deletedId = (payload.old as { id?: string } | null)?.id;
          if (!deletedId) return;
          setMessages((prev) => {
            const next = prev.filter((m) => m.id !== deletedId);
            setLastMessageByRoom((last) => {
              const updated = { ...last };
              for (const [roomId, msg] of Object.entries(updated)) {
                if (msg.id === deletedId) {
                  if (roomId === activeRoomId && next.length > 0) {
                    updated[roomId] = next[next.length - 1];
                  } else {
                    delete updated[roomId];
                  }
                }
              }
              return updated;
            });
            return next;
          });
          setReplyTo((prev) => (prev?.id === deletedId ? null : prev));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rooms" },
        (payload) => {
          const newRoom = payload.new as ChatRoom;
          setRooms((prev) =>
            prev.some((r) => r.id === newRoom.id) ? prev : [...prev, newRoom],
          );
        },
      )
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const count = Object.keys(state).length;
        setOnlineCount(Math.max(1, count));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED" && user) {
          await channel.track({ name: user.name, room: activeRoomId });
        }
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [hydrated, mode, activeRoomId, user, configVersion]);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.id === activeRoomId) ?? rooms[0] ?? null,
    [rooms, activeRoomId],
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

  const handleSend = async () => {
    if (!user || !activeRoom || sending) return;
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
      setLastMessageByRoom((prev) => ({ ...prev, [sent.room_id]: sent }));
      setMessages((prev) =>
        prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
      );
    }
  };

  const handleDeleteMessage = async (msg: ChatMessage) => {
    if (!user || msg.sender_id !== user.id || deletingId) return;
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

    setMessages((prev) => {
      const next = prev.filter((m) => m.id !== msg.id);
      setLastMessageByRoom((last) => {
        if (last[msg.room_id]?.id !== msg.id) return last;
        const updated = { ...last };
        const latest = next[next.length - 1];
        if (latest) updated[msg.room_id] = latest;
        else delete updated[msg.room_id];
        return updated;
      });
      return next;
    });
    setReplyTo((prev) => (prev?.id === msg.id ? null : prev));
  };

  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = setTimeout(() => setConfirmDeleteId(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDeleteId]);

  const handleCreateRoom = async (name: string, description: string) => {
    if (!user) return;
    const res = await createRoom({ name, description, user });
    if (res.error) {
      throw new Error(res.error);
    }
    if (res.room) {
      const created = res.room;
      setRooms((prev) =>
        prev.some((r) => r.id === created.id) ? prev : [...prev, created],
      );
      setActiveRoomId(created.id);
      setMobileChatOpen(true);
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
    if (!user || !activeRoom || isRecording || uploadingVoice) return;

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

      // Live microphone waveform meter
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
        // Ignore visualizer failure; recording continues normally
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
          setLastMessageByRoom((prev) => ({ ...prev, [sent.room_id]: sent }));
          setMessages((prev) =>
            prev.some((m) => m.id === sent.id) ? prev : [...prev, sent],
          );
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
              onClick={() => setShowSupabaseModal(true)}
              title="Supabase sozlamalari"
              className={`rounded-full p-2 transition ${
                isDark ? "text-slate-300 hover:bg-[#242f3d]" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Database className="h-4 w-4" />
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
              onClick={() => setShowNewRoomModal(true)}
              title="Yangi chat yaratish"
              className="rounded-full bg-[#3390ec]/15 p-2 text-[#5ca8f6] transition hover:bg-[#3390ec]/25"
            >
              <MessageSquarePlus className="h-4 w-4" />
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
            <p className="py-8 text-center text-xs text-slate-400">
              Chat topilmadi
            </p>
          ) : (
            filteredRooms.map((room) => {
              const active = room.id === activeRoom?.id;
              const lastMsg = lastMessageByRoom[room.id];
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
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
                    style={{ backgroundColor: room.avatar_color }}
                  >
                    {getInitials(room.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold">
                        {room.name}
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
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: user.color }}
              >
                {getInitials(user.name)}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className={`truncate text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  {user.username ? `@${user.username}` : "Onlayn"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditingProfile(true)}
              title="Ismni o'zgartirish"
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
              <>
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: activeRoom.avatar_color }}
                >
                  {getInitials(activeRoom.name)}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold">
                    {activeRoom.name}
                  </h2>
                  <p className={`truncate text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    {mode === "supabase"
                      ? `${onlineCount} ta faol • ${activeRoom.description || "Realtime chat"}`
                      : activeRoom.description || "Lokal chat xonasi"}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium sm:inline-flex ${
                mode === "supabase"
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-amber-500/15 text-amber-400"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {mode === "supabase" ? "Jonli Supabase" : "Lokal Demo"}
            </span>
          </div>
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
                            <div
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold text-white shadow"
                              style={{ backgroundColor: msg.sender_color }}
                            >
                              {getInitials(msg.sender_name)}
                            </div>
                          )}
                        </div>
                      )}

                      {isMine && (
                        <div className="mb-1 flex items-center gap-1 opacity-75 transition sm:opacity-0 sm:group-hover:opacity-100">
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
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            textareaRef.current?.focus();
                          }}
                          title="Javob yozish"
                          className="mb-1 rounded-full p-1.5 text-slate-400 opacity-75 transition hover:bg-black/25 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                        >
                          <Reply className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </React.Fragment>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* Message Composer */}
        <footer
          className={`shrink-0 border-t px-3 py-2.5 sm:px-5 ${
            isDark
              ? "border-[#0b111a] bg-[#17212b]"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="mx-auto max-w-3xl">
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
                  <div
                    className={`absolute bottom-14 left-0 z-20 flex flex-wrap gap-1.5 rounded-2xl border p-2.5 shadow-xl ${
                      isDark
                        ? "border-[#2b3947] bg-[#1e2c3a]"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => prev + emoji);
                          textareaRef.current?.focus();
                        }}
                        className="rounded-lg p-1.5 text-lg transition hover:scale-110 hover:bg-white/10"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((p) => !p)}
                  title="Emoji"
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                    isDark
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
                  placeholder={uploadingVoice ? "Ovozli xabar yuklanmoqda..." : "Xabar yozing..."}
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
          </div>
        </footer>
      </main>

      {/* Modals */}
      {(!user || editingProfile) && (
        <WelcomeModal
          initialUser={editingProfile ? user : null}
          onComplete={handleSaveUser}
          onCancel={editingProfile && user ? () => setEditingProfile(false) : undefined}
          isDark={isDark}
        />
      )}

      {showNewRoomModal && (
        <NewRoomModal
          isDark={isDark}
          onCreate={handleCreateRoom}
          onClose={() => setShowNewRoomModal(false)}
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
