"use client";

import React, { useState } from "react";
import { EMOJI_CATEGORIES } from "@/lib/constants";

interface EmojiPickerProps {
  isDark: boolean;
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ isDark, onSelect }: EmojiPickerProps) {
  const [activeTab, setActiveTab] = useState(EMOJI_CATEGORIES[0].id);

  const currentCategory =
    EMOJI_CATEGORIES.find((cat) => cat.id === activeTab) ?? EMOJI_CATEGORIES[0];

  return (
    <div
      className={`absolute bottom-14 left-0 z-30 w-[300px] overflow-hidden rounded-2xl border shadow-2xl sm:w-[330px] ${
        isDark
          ? "border-[#2b3947] bg-[#1e2c3a] text-white"
          : "border-slate-200 bg-white text-slate-900"
      }`}
    >
      {/* Category Tabs */}
      <div
        className={`flex items-center justify-between border-b px-2 py-1.5 ${
          isDark ? "border-[#2b3947] bg-[#17212b]" : "border-slate-200 bg-slate-50"
        }`}
      >
        {EMOJI_CATEGORIES.map((cat) => {
          const active = cat.id === currentCategory.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveTab(cat.id)}
              title={cat.label}
              className={`rounded-lg px-2 py-1 text-base transition ${
                active
                  ? "bg-[#3390ec]/25 scale-105"
                  : "opacity-70 hover:bg-white/10 hover:opacity-100"
              }`}
            >
              {cat.icon}
            </button>
          );
        })}
      </div>

      {/* Category Label */}
      <div className="px-3 pt-2 pb-1 text-[11px] font-semibold opacity-70">
        {currentCategory.label}
      </div>

      {/* Emoji Grid */}
      <div className="grid max-h-[210px] grid-cols-8 gap-0.5 overflow-y-auto px-2 pb-2.5">
        {currentCategory.emojis.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSelect(emoji)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-xl transition hover:scale-110 hover:bg-white/10"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
