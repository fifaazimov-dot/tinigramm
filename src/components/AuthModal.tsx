"use client";

import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Phone,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { uploadAvatarImage } from "@/lib/avatar-upload";
import {
  AVATAR_PALETTE,
  normalizePhoneClient,
  pickColorForName,
} from "@/lib/constants";
import { loginAccount, registerAccount } from "@/lib/chat-service";
import type { ChatUser } from "@/types/chat";

interface AuthModalProps {
  isDark: boolean;
  onSuccess: (user: ChatUser) => void;
  onOpenSupabaseModal: () => void;
}

export function AuthModal({
  isDark,
  onSuccess,
  onOpenSupabaseModal,
}: AuthModalProps) {
  const [tab, setTab] = useState<"register" | "login">("register");
  const [registerStep, setRegisterStep] = useState<1 | 2>(1);
  const [phone, setPhone] = useState("+998");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [selectedColor, setSelectedColor] = useState<string>(AVATAR_PALETTE[0]);
  const [touchedColor, setTouchedColor] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [schemaOutdated, setSchemaOutdated] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveColor = touchedColor
    ? selectedColor
    : pickColorForName(name.trim() || "Tinigramm");

  const handleAvatarPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingAvatar(true);
    setError("");
    const res = await uploadAvatarImage(file);
    setUploadingAvatar(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.url) {
      setAvatarUrl(res.url);
    }
  };

  const handleNextStep = () => {
    setError("");
    if (!normalizePhoneClient(phone)) {
      setError("Telefon raqamingizni to'g'ri kiriting (masalan: +998901234567).");
      return;
    }
    if (name.trim().length < 2) {
      setError("Ismingiz kamida 2 ta harfdan iborat bo'lishi kerak.");
      return;
    }
    setRegisterStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || uploadingAvatar) return;

    if (tab === "register" && registerStep === 1) {
      handleNextStep();
      return;
    }

    setError("");
    setSchemaOutdated(false);
    setSubmitting(true);

    if (tab === "register") {
      const res = await registerAccount({
        phone,
        password,
        name,
        username,
        color: effectiveColor,
        avatarUrl,
      });
      setSubmitting(false);
      if (res.schemaOutdated) setSchemaOutdated(true);
      if (res.error || !res.user) {
        setError(res.error || "Ro'yxatdan o'tishda xatolik.");
        return;
      }
      onSuccess(res.user);
      return;
    }

    const res = await loginAccount({ phone, password });
    setSubmitting(false);
    if (res.schemaOutdated) setSchemaOutdated(true);
    if (res.error || !res.user) {
      setError(res.error || "Kirishda xatolik.");
      return;
    }
    onSuccess(res.user);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
          isDark
            ? "border-[#242f3d] bg-[#17212b] text-white"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="relative">
            {tab === "register" ? (
              <Avatar
                name={name.trim() || "T"}
                color={effectiveColor}
                avatarUrl={avatarUrl}
                size="xl"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#3390ec] text-white shadow-lg">
                <Send className="h-7 w-7 -translate-x-0.5 translate-y-0.5" />
              </div>
            )}

            {tab === "register" && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleAvatarPick(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  title="Profil rasmi qo'yish"
                  className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#3390ec] text-white shadow ring-2 ring-[#17212b] transition hover:bg-[#2b82d8]"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                </button>
              </>
            )}
          </div>
          {tab === "register" && uploadingAvatar && (
            <p className="mt-1.5 text-[11px] text-[#5ca8f6]">Rasm yuklanmoqda...</p>
          )}
          {tab === "register" && avatarUrl && !uploadingAvatar && (
            <button
              type="button"
              onClick={() => setAvatarUrl(null)}
              className="mt-1.5 text-[11px] text-rose-400 hover:underline"
            >
              Rasmni olib tashlash
            </button>
          )}

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#3390ec]/15 px-3 py-1 text-xs font-medium text-[#5ca8f6]">
            <Sparkles className="h-3.5 w-3.5" />
            Tinigramm
          </div>
          <h1 className="mt-2 text-xl font-bold tracking-tight">
            {tab === "register"
              ? registerStep === 1
                ? "Ro'yxatdan o'tish (1/2)"
                : "Parol va Username (2/2)"
              : "Tinigramm'ga kirish"}
          </h1>
          <p className={`mt-1 text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
            {tab === "register"
              ? registerStep === 1
                ? "Avval telefon raqamingiz va ismingizni kiriting"
                : "Endi maxfiy parol qo'ying va xohlasangiz @username tanlang"
              : "Raqamingiz va maxfiy parolingizni kiriting"}
          </p>
        </div>

        {/* Mode Tabs */}
        <div
          className={`mb-4 grid grid-cols-2 rounded-xl p-1 ${
            isDark ? "bg-[#0e1621]" : "bg-slate-100"
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setTab("register");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              tab === "register"
                ? "bg-[#3390ec] text-white shadow"
                : isDark
                  ? "text-slate-400 hover:text-white"
                  : "text-slate-600"
            }`}
          >
            Yangi akkaunt
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("login");
              setError("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              tab === "login"
                ? "bg-[#3390ec] text-white shadow"
                : isDark
                  ? "text-slate-400 hover:text-white"
                  : "text-slate-600"
            }`}
          >
            Kirish
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {tab === "register" && registerStep === 1 && (
            <>
              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Telefon raqamingiz *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    required
                    autoFocus
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998901234567"
                    className={`w-full rounded-xl border py-2.5 pr-4 pl-10 text-sm outline-none transition ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Ismingiz *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masalan: Azizbek"
                    className={`w-full rounded-xl border py-2.5 pr-4 pl-10 text-sm outline-none transition ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                </div>
              </div>

              {!avatarUrl && (
                <div>
                  <label
                    className={`mb-1.5 block text-xs font-semibold ${
                      isDark ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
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
                          className={`h-6 w-6 rounded-full transition-transform ${
                            active
                              ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#17212b]"
                              : "opacity-80 hover:opacity-100"
                          }`}
                          style={{ backgroundColor: color }}
                          aria-label={`Rang ${color}`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === "register" && registerStep === 2 && (
            <>
              <div
                className={`flex items-center justify-between rounded-xl px-3.5 py-2 text-xs ${
                  isDark ? "bg-[#0e1621] text-slate-300" : "bg-slate-100 text-slate-700"
                }`}
              >
                <div className="min-w-0">
                  <span className="font-semibold">{name.trim()}</span>
                  <span className="mx-1.5 opacity-50">•</span>
                  <span className="text-[#5ca8f6]">{normalizePhoneClient(phone) || phone}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRegisterStep(1);
                    setError("");
                  }}
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[#5ca8f6] hover:underline"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  O&apos;zgartirish
                </button>
              </div>

              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Yangi maxfiy parol *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoFocus
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Kamida 4 ta belgi"
                    className={`w-full rounded-xl border py-2.5 pr-10 pl-10 text-sm outline-none transition ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Parolni ko'rsatish"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-1">
                <div className="mb-1.5">
                  <p className="text-lg font-extrabold tracking-wide text-[#3390ec]">
                    IXTIYORIY
                  </p>
                  <p className={`text-[11px] ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                    Bo&apos;sh qoldirsangiz, Tinigramm o&apos;zi takrorlanmas @username qo&apos;yadi
                  </p>
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-semibold text-[#5ca8f6]">
                    @
                  </span>
                  <input
                    type="text"
                    maxLength={30}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Username (xohlasangiz yozing)"
                    className={`w-full rounded-xl border py-2.5 pr-4 pl-8 text-sm outline-none transition ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                </div>
              </div>
            </>
          )}

          {tab === "login" && (
            <>
              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Telefon raqamingiz *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    required
                    autoFocus
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998901234567"
                    className={`w-full rounded-xl border py-2.5 pr-4 pl-10 text-sm outline-none transition ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  Maxfiy parol *
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={4}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Parolingiz"
                    className={`w-full rounded-xl border py-2.5 pr-10 pl-10 text-sm outline-none transition ${
                      isDark
                        ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500 focus:border-[#3390ec]"
                        : "border-slate-200 bg-slate-50 text-slate-900 focus:border-[#3390ec]"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Parolni ko'rsatish"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-300">
              <p>{error}</p>
              {schemaOutdated && (
                <button
                  type="button"
                  onClick={onOpenSupabaseModal}
                  className="mt-1.5 font-semibold text-[#5ca8f6] underline"
                >
                  SQL skriptni ko&apos;rish va nusxalash →
                </button>
              )}
            </div>
          )}

          {tab === "register" && registerStep === 1 ? (
            <button
              type="button"
              onClick={handleNextStep}
              disabled={uploadingAvatar}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3390ec] px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#2b82d8] disabled:opacity-60"
            >
              <span>Davom etish</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting || uploadingAvatar}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3390ec] px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#2b82d8] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {submitting
                ? "Tekshirilmoqda..."
                : tab === "register"
                  ? "Ro'yxatdan o'tish va kirish"
                  : "Kirish"}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
