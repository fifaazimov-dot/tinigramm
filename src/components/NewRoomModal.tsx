"use client";

import React, { useState } from "react";
import { Globe, Hash, Megaphone, Users, X } from "lucide-react";

interface NewRoomModalProps {
  isDark: boolean;
  isInUmumiy: boolean;
  onCreate: (kind: "group" | "channel", name: string, description: string) => Promise<void>;
  onJoinByCode: (roomId: string) => Promise<void>;
  onClose: () => void;
}

export function NewRoomModal({
  isDark,
  isInUmumiy,
  onCreate,
  onJoinByCode,
  onClose,
}: NewRoomModalProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [kind, setKind] = useState<"group" | "channel">("group");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (mode === "create") {
        if (!name.trim()) {
          setError("Nomini kiriting.");
          setLoading(false);
          return;
        }
        await onCreate(kind, name, description);
      } else {
        const cleanCode = joinCode
          .trim()
          .replace(/^.*?\?join=/, "")
          .trim();
        if (!cleanCode) {
          setError("Taklif kodi yoki havolani kiriting.");
          setLoading(false);
          return;
        }
        await onJoinByCode(cleanCode);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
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
          <h2 className="text-lg font-semibold">Yangi Guruh yoki Kanal</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className={`mb-4 grid grid-cols-2 rounded-xl p-1 ${isDark ? "bg-[#0e1621]" : "bg-slate-100"}`}>
          <button
            type="button"
            onClick={() => {
              setMode("create");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "create"
                ? "bg-[#3390ec] text-white shadow"
                : isDark
                  ? "text-slate-400 hover:text-white"
                  : "text-slate-600"
            }`}
          >
            Yangi yaratish
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("join");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === "join"
                ? "bg-[#3390ec] text-white shadow"
                : isDark
                  ? "text-slate-400 hover:text-white"
                  : "text-slate-600"
            }`}
          >
            Kod bilan qo&apos;shilish
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mode === "create" ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setKind("group")}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                    kind === "group"
                      ? "border-[#3390ec] bg-[#3390ec]/15 text-[#5ca8f6]"
                      : isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-slate-300"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <Users className="h-5 w-5" />
                  <span className="text-xs font-semibold">Guruh</span>
                  <span className="text-[10px] opacity-75">Hamma yoza oladi</span>
                </button>
                <button
                  type="button"
                  onClick={() => setKind("channel")}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition ${
                    kind === "channel"
                      ? "border-[#3390ec] bg-[#3390ec]/15 text-[#5ca8f6]"
                      : isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-slate-300"
                        : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  <Megaphone className="h-5 w-5" />
                  <span className="text-xs font-semibold">Kanal</span>
                  <span className="text-[10px] opacity-75">Faqat egasi yozadi</span>
                </button>
              </div>

              <div>
                <label className={`mb-1.5 block text-xs font-semibold uppercase ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  {kind === "channel" ? "Kanal nomi *" : "Guruh nomi *"}
                </label>
                <input
                  type="text"
                  autoFocus
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={kind === "channel" ? "Masalan: Mening kanalam" : "Masalan: Sinfdoshlar"}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${
                    isDark
                      ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                      : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                  }`}
                />
              </div>

              <div>
                <label className={`mb-1.5 block text-xs font-semibold uppercase ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Tavsif (ixtiyoriy)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qisqacha ma'lumot..."
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${
                    isDark
                      ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                      : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                  }`}
                />
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div>
                <label className={`mb-1.5 block text-xs font-semibold uppercase ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Guruh / Kanal kodi yoki havolasi
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    autoFocus
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Masalan: sinfdoshlar-a1b2c3"
                    className={`w-full rounded-xl border py-2.5 pr-4 pl-9 text-sm outline-none ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                </div>
              </div>

              {!isInUmumiy && (
                <button
                  type="button"
                  onClick={() => {
                    void onJoinByCode("umumiy").then(onClose).catch((err) => {
                      setError(err instanceof Error ? err.message : "Xatolik.");
                    });
                  }}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${
                    isDark
                      ? "border-[#2b5278] bg-[#242f3d]/70 text-[#5ca8f6] hover:bg-[#242f3d]"
                      : "border-blue-200 bg-blue-50 text-[#3390ec]"
                  }`}
                >
                  <Globe className="h-4 w-4" />
                  Umumiy Chat&apos;ga qaytish
                </button>
              )}
            </div>
          )}

          {error && (
            <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-400">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-xl px-4 py-2 text-sm font-medium ${
                isDark ? "bg-[#242f3d] text-slate-200 hover:bg-[#2d3b4c]" : "bg-slate-100 text-slate-700"
              }`}
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#3390ec] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2b82d8] disabled:opacity-60"
            >
              {loading
                ? "Kuting..."
                : mode === "create"
                  ? "Yaratish"
                  : "Qo'shilish"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
