"use client";

import React, { useState } from "react";
import { MessageCircle, Search, UserPlus, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { findUserByQuery, startDirectChat } from "@/lib/chat-service";
import type { ChatPeer, ChatRoom } from "@/types/chat";

interface ContactsModalProps {
  contacts: ChatPeer[];
  isDark: boolean;
  onStartedChat: (room: ChatRoom) => void;
  onClose: () => void;
}

export function ContactsModal({
  contacts,
  isDark,
  onStartedChat,
  onClose,
}: ContactsModalProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [foundUser, setFoundUser] = useState<ChatPeer | null>(null);
  const [searchedOnce, setSearchedOnce] = useState(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true);
    setError("");
    setSearchedOnce(true);

    const res = await findUserByQuery(query);
    setSearching(false);

    if (res.error) {
      setError(res.error);
      setFoundUser(null);
      return;
    }
    setFoundUser(res.user ?? null);
  };

  const handleStartDm = async (targetId: string) => {
    if (startingId) return;
    setStartingId(targetId);
    setError("");
    const res = await startDirectChat(targetId);
    setStartingId(null);

    if (res.error || !res.room) {
      setError(res.error || "Chat ochishda xatolik.");
      return;
    }
    onStartedChat(res.room);
    onClose();
  };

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
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#3390ec]/20 text-[#3390ec]">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Kontaktlar va Shaxsiy chat</h2>
              <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                Telefon raqam yoki @username orqali toping
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSearch(e)} className="mb-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="+998901234567 yoki @username"
              className={`w-full rounded-xl border py-2.5 pr-3 pl-9 text-sm outline-none ${
                isDark
                  ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                  : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
              }`}
            />
          </div>
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="rounded-xl bg-[#3390ec] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#2b82d8] disabled:opacity-50"
          >
            {searching ? "..." : "Topish"}
          </button>
        </form>

        {error && (
          <p className="mb-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-400">
            {error}
          </p>
        )}

        {foundUser && (
          <div
            className={`mb-4 flex items-center justify-between rounded-xl border p-3 ${
              isDark
                ? "border-[#2b5278] bg-[#242f3d]/70"
                : "border-blue-200 bg-blue-50"
            }`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <Avatar
                name={foundUser.name}
                color={foundUser.color}
                avatarUrl={foundUser.avatar_url}
                size="md"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{foundUser.name}</p>
                <p className={`truncate text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  {foundUser.username ? `@${foundUser.username} • ` : ""}
                  {foundUser.phone}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleStartDm(foundUser.id)}
              disabled={startingId === foundUser.id}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#3390ec] px-3 py-2 text-xs font-semibold text-white hover:bg-[#2b82d8]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Yozish
            </button>
          </div>
        )}

        {searchedOnce && !searching && !foundUser && !error && (
          <p className={`mb-4 text-center text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            Bunday raqam yoki @username topilmadi. Do&apos;stingiz avval Tinigramm&apos;da ro&apos;yxatdan o&apos;tgan bo&apos;lishi kerak.
          </p>
        )}

        <div>
          <p className={`mb-2 text-xs font-semibold uppercase ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            Saqlangan kontaktlar ({contacts.length})
          </p>
          {contacts.length === 0 ? (
            <p className={`py-4 text-center text-xs ${isDark ? "text-slate-500" : "text-slate-400"}`}>
              Hali kontaktlar yo&apos;q — do&apos;stingiz raqamini qidiring.
            </p>
          ) : (
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {contacts.map((contact) => (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => void handleStartDm(contact.id)}
                  disabled={startingId === contact.id}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${
                    isDark ? "hover:bg-[#242f3d]" : "hover:bg-slate-100"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar
                      name={contact.name}
                      color={contact.color}
                      avatarUrl={contact.avatar_url}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{contact.name}</p>
                      <p className={`truncate text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                        {contact.username ? `@${contact.username}` : contact.phone}
                      </p>
                    </div>
                  </div>
                  <MessageCircle className="h-4 w-4 shrink-0 text-[#3390ec]" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
