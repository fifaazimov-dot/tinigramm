"use client";

import React, { useState } from "react";
import { MessageSquarePlus, X } from "lucide-react";

interface NewRoomModalProps {
  isDark: boolean;
  onCreate: (name: string, description: string) => Promise<void>;
  onClose: () => void;
}

export function NewRoomModal({ isDark, onCreate, onClose }: NewRoomModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Chat nomini kiriting.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await onCreate(name, description);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chat yaratishda xatolik yuz berdi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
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
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold">Yangi guruh / chat</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`mb-1.5 block text-xs font-semibold uppercase ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Chat nomi *
            </label>
            <input
              type="text"
              autoFocus
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan: Do'stlar klubi"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${
                isDark
                  ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                  : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-[#3390ec]"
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
              placeholder="Bu chat nima haqida?"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${
                isDark
                  ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                  : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-[#3390ec]"
              }`}
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-400">{error}</p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`rounded-xl px-4 py-2 text-sm font-medium ${
                isDark ? "bg-[#242f3d] text-slate-200 hover:bg-[#2d3b4c]" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#3390ec] px-4 py-2 text-sm font-semibold text-white hover:bg-[#2b82d8] disabled:opacity-60"
            >
              {loading ? "Yaratilmoqda..." : "Yaratish"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
