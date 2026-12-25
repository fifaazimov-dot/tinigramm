"use client";

import React, { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import { AVATAR_PALETTE, getInitials, pickColorForName } from "@/lib/constants";
import type { ChatUser } from "@/types/chat";

interface WelcomeModalProps {
  initialUser?: ChatUser | null;
  onComplete: (user: ChatUser) => void;
  onCancel?: () => void;
  isDark: boolean;
}

export function WelcomeModal({
  initialUser,
  onComplete,
  onCancel,
  isDark,
}: WelcomeModalProps) {
  const [name, setName] = useState(initialUser?.name ?? "");
  const [username, setUsername] = useState(initialUser?.username ?? "");
  const [selectedColor, setSelectedColor] = useState<string>(
    initialUser?.color ?? AVATAR_PALETTE[0],
  );
  const [touchedColor, setTouchedColor] = useState(Boolean(initialUser?.color));
  const [error, setError] = useState("");

  const previewName = name.trim() || "Tinigramm";
  const effectiveColor = touchedColor ? selectedColor : pickColorForName(previewName);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Iltimos, kamida 2 ta harfdan iborat ismingizni kiriting.");
      return;
    }
    const cleanUser = username.trim().replace(/^@+/, "").slice(0, 30);
    const id =
      initialUser?.id ||
      (typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `user-${Date.now()}`);

    onComplete({
      id,
      name: trimmed.slice(0, 50),
      username: cleanUser || undefined,
      color: effectiveColor,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl transition-colors ${
          isDark
            ? "border-[#242f3d] bg-[#17212b] text-white"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-16 w-16 items-center justify-center rounded-full text-xl font-bold text-white shadow-lg transition-colors"
            style={{ backgroundColor: effectiveColor }}
          >
            {name.trim() ? getInitials(name) : <Send className="h-7 w-7 -translate-x-0.5 translate-y-0.5" />}
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#3390ec]/15 px-3 py-1 text-xs font-medium text-[#5ca8f6]">
            <Sparkles className="h-3.5 w-3.5" />
            Tinigramm
          </div>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight">
            {initialUser ? "Profilni tahrirlash" : "Tinigramm'ga xush kelibsiz!"}
          </h1>
          <p className={`mt-1 text-sm ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            Chatga kirishdan oldin o&apos;zingizni tanishtiring — ismingiz xabarlarda ko&apos;rinadi.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`mb-1.5 block text-xs font-semibold uppercase tracking-wide ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Ismingiz *
            </label>
            <input
              type="text"
              autoFocus
              maxLength={50}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              placeholder="Masalan: Azizbek"
              className={`w-full rounded-xl border px-4 py-3 text-sm outline-none transition ${
                isDark
                  ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                  : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-[#3390ec]"
              }`}
            />
          </div>

          <div>
            <label className={`mb-1.5 block text-xs font-semibold uppercase tracking-wide ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Username (ixtiyoriy)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                @
              </span>
              <input
                type="text"
                maxLength={30}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="azizbek_dev"
                className={`w-full rounded-xl border py-2.5 pl-8 pr-4 text-sm outline-none transition ${
                  isDark
                    ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                    : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-[#3390ec]"
                }`}
              />
            </div>
          </div>

          <div>
            <label className={`mb-2 block text-xs font-semibold uppercase tracking-wide ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Avatar rangi
            </label>
            <div className="flex flex-wrap gap-2">
              {AVATAR_PALETTE.map((color) => {
                const active = effectiveColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setSelectedColor(color);
                      setTouchedColor(true);
                    }}
                    className={`h-7 w-7 rounded-full transition-transform ${
                      active ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#17212b]" : "opacity-80 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Rang ${color}`}
                  />
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-400">{error}</p>
          )}

          <div className="flex gap-2 pt-2">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className={`flex-1 rounded-xl px-4 py-3 text-sm font-medium transition ${
                  isDark
                    ? "bg-[#242f3d] text-slate-200 hover:bg-[#2d3b4c]"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Bekor qilish
              </button>
            )}
            <button
              type="submit"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#3390ec] px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#2b82d8] active:scale-[0.99]"
            >
              <Send className="h-4 w-4" />
              {initialUser ? "Saqlash" : "Chatni boshlash"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
