"use client";

import React, { useState } from "react";
import { Check, Copy, LogOut, UserPlus, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { addMemberToRoom } from "@/lib/chat-service";
import type { ChatRoom } from "@/types/chat";

interface RoomInfoModalProps {
  room: ChatRoom;
  isDark: boolean;
  onMemberAdded: (targetUserId: string) => void;
  onLeaveRoom: (roomId: string) => Promise<void>;
  onClose: () => void;
}

export function RoomInfoModal({
  room,
  isDark,
  onMemberAdded,
  onLeaveRoom,
  onClose,
}: RoomInfoModalProps) {
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const isGroupOrChannel = room.kind === "group" || room.kind === "channel";
  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}?join=${room.id}`
      : `https://tinigramm.vercel.app?join=${room.id}`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || adding) return;
    setAdding(true);
    setError("");
    setFeedback("");

    const res = await addMemberToRoom(room.id, query);
    setAdding(false);

    if (res.error || !res.addedUser) {
      setError(res.error || "A'zo qo'shilmadi.");
      return;
    }

    setQuery("");
    setFeedback(`${res.addedUser.name} chatga qo'shildi!`);
    onMemberAdded(res.addedUser.id);
  };

  const handleLeave = async () => {
    setLeaving(true);
    await onLeaveRoom(room.id);
    setLeaving(false);
    onClose();
  };

  const kindLabel =
    room.kind === "general"
      ? "Umumiy chat"
      : room.kind === "channel"
        ? "Kanal"
        : room.kind === "group"
          ? "Guruh"
          : "Shaxsiy chat";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
          isDark
            ? "border-[#242f3d] bg-[#17212b] text-white"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold">Chat ma&apos;lumotlari</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 flex items-center gap-3.5">
          <Avatar
            name={room.name}
            color={room.avatar_color}
            avatarUrl={room.avatar_url}
            size="lg"
          />
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold">{room.name}</h3>
            <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              {kindLabel} • {room.member_count ?? 1} ta a&apos;zo
            </p>
            {room.description && (
              <p className="mt-1 text-xs opacity-80">{room.description}</p>
            )}
          </div>
        </div>

        {isGroupOrChannel && (
          <div className="mb-4 space-y-3">
            <div
              className={`rounded-xl border p-3 ${
                isDark ? "border-[#2b3947] bg-[#0e1621]" : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold">Taklif havolasi (kod: {room.id})</span>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#3390ec]/20 px-2.5 py-1 text-[11px] font-medium text-[#5ca8f6] hover:bg-[#3390ec]/30"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "Nusxalandi" : "Havolani nusxalash"}
                </button>
              </div>
              <p className="truncate text-[11px] opacity-70">{inviteUrl}</p>
            </div>

            <form onSubmit={(e) => void handleAddMember(e)} className="space-y-2">
              <label className={`block text-xs font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                Telefon raqam yoki @username orqali a&apos;zo qo&apos;shish
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="+998901234567 yoki @username"
                  className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${
                    isDark
                      ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                      : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                  }`}
                />
                <button
                  type="submit"
                  disabled={adding || !query.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#3390ec] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2b82d8] disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Qo&apos;shish
                </button>
              </div>
            </form>
          </div>
        )}

        {feedback && (
          <p className="mb-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs text-emerald-400">
            {feedback}
          </p>
        )}
        {error && (
          <p className="mb-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-400">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={() => void handleLeave()}
          disabled={leaving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/15 py-2.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/25 disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" />
          {leaving
            ? "Chiqilmoqda..."
            : room.kind === "dm"
              ? "Chatni tark etish"
              : room.kind === "channel"
                ? "Kanaldan chiqish"
                : room.kind === "general"
                  ? "Umumiy chatdan chiqish"
                  : "Guruhdan chiqish"}
        </button>
      </div>
    </div>
  );
}
