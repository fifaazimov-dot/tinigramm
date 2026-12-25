"use client";

import React, { useState } from "react";
import { Check, Copy, Database, ExternalLink, X } from "lucide-react";
import { DEFAULT_SUPABASE_URL } from "@/lib/constants";
import { getEffectiveSupabaseConfig, saveRuntimeSupabaseConfig } from "@/lib/supabase";

interface SupabaseModalProps {
  isDark: boolean;
  isEnvConfigured: boolean;
  onSaved: () => void;
  onClose: () => void;
}

export function SupabaseModal({
  isDark,
  isEnvConfigured,
  onSaved,
  onClose,
}: SupabaseModalProps) {
  const existing = getEffectiveSupabaseConfig();
  const [url, setUrl] = useState(existing?.url || DEFAULT_SUPABASE_URL);
  const [anonKey, setAnonKey] = useState(existing?.anonKey || "");
  const [copied, setCopied] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveRuntimeSupabaseConfig({ url, anonKey });
    onSaved();
    onClose();
  };

  const handleDisconnect = () => {
    saveRuntimeSupabaseConfig(null);
    setAnonKey("");
    onSaved();
    onClose();
  };

  const copySql = async () => {
    const res = await fetch("/schema.sql");
    const sqlText = await res.text();
    await navigator.clipboard.writeText(sqlText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div
        className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-5 shadow-2xl ${
          isDark
            ? "border-[#242f3d] bg-[#17212b] text-white"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">Supabase Realtime ulash</h2>
              <p className={`text-xs ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                Loyiha: vgdlbfukvqjlcrmchjij (tinigramm)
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

        {isEnvConfigured ? (
          <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
            Environment variables (<code>.env.local</code> / Vercel) orqali Supabase ulangan.
          </div>
        ) : (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-300">
            Hozir ilova <strong>Lokal Rejim</strong>da ishlayapti. Barcha qurilmalarda birga yozishish uchun Supabase Dashboard → <strong>Project Settings → API Keys</strong> bo&apos;limidan <strong>Publishable / anon</strong> kalitni kiriting.
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className={`mb-1 block text-xs font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
              Supabase Project URL
            </label>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={isEnvConfigured}
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                isDark
                  ? "border-[#2b3947] bg-[#0e1621] text-white disabled:opacity-60"
                  : "border-slate-200 bg-slate-50 text-slate-900 disabled:opacity-60"
              }`}
            />
          </div>

          {!isEnvConfigured && (
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className={`text-xs font-semibold ${isDark ? "text-slate-400" : "text-slate-500"}`}>
                  Publishable / Anon Public Key
                </label>
                <a
                  href="https://supabase.com/dashboard/project/vgdlbfukvqjlcrmchjij/settings/api-keys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-[#5ca8f6] hover:underline"
                >
                  Kalitni olish <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <input
                type="text"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="sb_publishable_... yoki eyJhbGci..."
                className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                  isDark
                    ? "border-[#2b3947] bg-[#0e1621] text-white placeholder:text-slate-500"
                    : "border-slate-200 bg-slate-50 text-slate-900 placeholder:text-slate-400"
                }`}
              />
            </div>
          )}

          <div className="rounded-xl border border-[#2b3947] bg-[#0e1621]/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Supabase SQL Editor uchun skript
              </span>
              <button
                type="button"
                onClick={() => void copySql()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#242f3d] px-2.5 py-1 text-[11px] text-slate-200 hover:bg-[#2f3d4f]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Nusxalandi" : "SQL nusxalash"}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Nusxalangan SQL kodni{" "}
              <a
                href="https://supabase.com/dashboard/project/vgdlbfukvqjlcrmchjij/sql/new"
                target="_blank"
                rel="noreferrer"
                className="text-[#5ca8f6] underline"
              >
                Supabase SQL Editor
              </a>
              &apos;ga tashlab bir marta <strong>Run</strong> bosing.
            </p>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            {!isEnvConfigured && existing?.anonKey && (
              <button
                type="button"
                onClick={handleDisconnect}
                className="rounded-xl bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/25"
              >
                Uzish
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className={`rounded-xl px-4 py-2 text-xs font-medium ${
                isDark ? "bg-[#242f3d] text-slate-200 hover:bg-[#2d3b4c]" : "bg-slate-100 text-slate-700"
              }`}
            >
              Yopish
            </button>
            {!isEnvConfigured && (
              <button
                type="submit"
                className="rounded-xl bg-[#3390ec] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2b82d8]"
              >
                Ulash va saqlash
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
