"use client";

import React, { useRef, useState } from "react";
import { Camera, Loader2, LogOut, Trash2, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { uploadAvatarImage } from "@/lib/avatar-upload";
import { AVATAR_PALETTE } from "@/lib/constants";
import {
  deleteAccountCompletely,
  logoutAccount,
  updateProfile,
} from "@/lib/chat-service";
import type { ChatUser } from "@/types/chat";

interface ProfileModalProps {
  user: ChatUser;
  isDark: boolean;
  onUpdated: (user: ChatUser) => void;
  onLoggedOut: () => void;
  onClose: () => void;
}

export function ProfileModal({
  user,
  isDark,
  onUpdated,
  onLoggedOut,
  onClose,
}: ProfileModalProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [color, setColor] = useState(user.color);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatar_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    const res = await uploadAvatarImage(file);
    setUploading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.url) {
      setAvatarUrl(res.url);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || uploading) return;
    setSaving(true);
    setError("");

    const res = await updateProfile({
      name,
      username,
      color,
      avatarUrl,
    });
    setSaving(false);

    if (res.error || !res.user) {
      setError(res.error || "Saqlashda xatolik.");
      return;
    }
    onUpdated(res.user);
    onClose();
  };

  const handleLogout = async () => {
    await logoutAccount();
    onLoggedOut();
    onClose();
  };

  const handleDeleteAccount = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    const res = await deleteAccountCompletely();
    setDeleting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    onLoggedOut();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/65 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl ${
          isDark
            ? "border-[#242f3d] bg-[#17212b] text-white"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Profil sozlamalari</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10"
            aria-label="Yopish"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 flex flex-col items-center">
          <div className="relative">
            <Avatar name={name || user.name} color={color} avatarUrl={avatarUrl} size="xl" />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleAvatarUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              title="Rasm yuklash"
              className="absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#3390ec] text-white shadow ring-2 ring-[#17212b] transition hover:bg-[#2b82d8]"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
          </div>
          {uploading && (
            <p className="mt-1.5 text-[11px] text-[#5ca8f6]">Rasm yuklanmoqda...</p>
          )}
          <p className="mt-2.5 text-xs font-medium text-[#5ca8f6]">{user.phone}</p>
          {avatarUrl && (
            <button
              type="button"
              onClick={() => setAvatarUrl(null)}
              className="mt-1 text-[11px] text-rose-400 hover:underline"
            >
              Rasmni olib tashlash
            </button>
          )}
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
          <div>
            <label className={`mb-1 block text-xs font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Ismingiz *
            </label>
            <input
              type="text"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none ${
                isDark
                  ? "border-[#2b3947] bg-[#0e1621] text-white focus:border-[#3390ec]"
                  : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
              }`}
            />
          </div>

          <div>
            <label className={`mb-1 block text-xs font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Username (har kimda takrorlanmas bo&apos;ladi)
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-slate-400">
                @
              </span>
              <input
                type="text"
                maxLength={30}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Noyob username"
                className={`w-full rounded-xl border py-2.5 pr-4 pl-8 text-sm outline-none ${
                  isDark
                    ? "border-[#2b3947] bg-[#0e1621] text-white focus:border-[#3390ec]"
                    : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                }`}
              />
            </div>
          </div>

          {!avatarUrl && (
            <div>
              <label className={`mb-1.5 block text-xs font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                Avatar rangi
              </label>
              <div className="flex flex-wrap gap-2">
                {AVATAR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`h-6 w-6 rounded-full transition-transform ${
                      color === c
                        ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#17212b]"
                        : "opacity-80 hover:opacity-100"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-400">{error}</p>
          )}

          <button
            type="submit"
            disabled={saving || uploading}
            className="w-full rounded-xl bg-[#3390ec] py-2.5 text-sm font-semibold text-white transition hover:bg-[#2b82d8] disabled:opacity-60"
          >
            {saving ? "Saqlanmoqda..." : "O'zgarishlarni saqlash"}
          </button>
        </form>

        <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
              isDark
                ? "bg-[#242f3d] text-slate-200 hover:bg-[#2d3b4c]"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <LogOut className="h-4 w-4" />
            Akkauntdan chiqish
          </button>

          <button
            type="button"
            onClick={() => void handleDeleteAccount()}
            disabled={deleting}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
              confirmDelete
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
            }`}
          >
            <Trash2 className="h-4 w-4" />
            {deleting
              ? "O'chirilmoqda..."
              : confirmDelete
                ? "Tasdiqlash: Profil va hamma xabarlarni o'chirish!"
                : "Profil va barcha xabarlarni o'chirib chiqish"}
          </button>
        </div>
      </div>
    </div>
  );
}
