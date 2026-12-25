"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { formatDuration } from "@/lib/constants";

interface VoiceMessagePlayerProps {
  messageId: string;
  audioUrl: string;
  durationSec: number;
  isMine: boolean;
  isDark: boolean;
}

const BAR_COUNT = 26;

function buildWaveform(seed: string): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < BAR_COUNT; i += 1) {
    hash ^= i * 37 + 13;
    hash = Math.imul(hash, 16777619);
    const normalized = Math.abs(hash % 100) / 100;
    const envelope = 0.45 + 0.55 * Math.sin(((i + 1) / (BAR_COUNT + 1)) * Math.PI);
    bars.push(Math.round((25 + normalized * 75) * envelope));
  }
  return bars;
}

export function VoiceMessagePlayer({
  messageId,
  audioUrl,
  durationSec,
  isMine,
  isDark,
}: VoiceMessagePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(Math.max(1, durationSec || 1));
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  const bars = useMemo(() => buildWaveform(messageId), [messageId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onDurationChange = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setDuration((prev) =>
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : Math.max(prev, audio.currentTime),
      );
    };
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    const onPause = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);

    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("durationchange", onDurationChange);
    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);

    return () => {
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
    };
  }, []);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      return;
    }

    // Pause any other active voice messages on the page
    document.querySelectorAll("audio[data-tinigramm-voice]").forEach((el) => {
      if (el !== audio && el instanceof HTMLAudioElement && !el.paused) {
        el.pause();
      }
    });

    try {
      audio.playbackRate = speed;
      await audio.play();
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSeek = (index: number) => {
    const audio = audioRef.current;
    if (!audio || duration <= 0) return;
    const target = ((index + 0.5) / BAR_COUNT) * duration;
    audio.currentTime = Math.min(duration, Math.max(0, target));
    setCurrentTime(audio.currentTime);
  };

  const cycleSpeed = () => {
    const next: 1 | 1.5 | 2 = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    setSpeed(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
  const activeBars = Math.round(progressRatio * BAR_COUNT);

  const buttonClasses = isMine
    ? isDark
      ? "bg-white text-[#2b5278] hover:bg-blue-50"
      : "bg-[#4fae4e] text-white hover:bg-[#449d43]"
    : "bg-[#3390ec] text-white hover:bg-[#2b82d8]";

  const barActiveClass = isMine
    ? isDark
      ? "bg-white"
      : "bg-[#4fae4e]"
    : "bg-[#3390ec]";

  const barIdleClass = isMine
    ? isDark
      ? "bg-white/35"
      : "bg-[#4fae4e]/30"
    : isDark
      ? "bg-slate-500/50"
      : "bg-slate-300";

  return (
    <div className="flex min-w-[210px] items-center gap-2.5 py-0.5 sm:min-w-[240px]">
      <audio ref={audioRef} src={audioUrl} preload="metadata" data-tinigramm-voice="true" />

      <button
        type="button"
        onClick={() => void togglePlay()}
        aria-label={isPlaying ? "To'xtatish" : "Tinglash"}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-sm transition active:scale-95 ${buttonClasses}`}
      >
        {isPlaying ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 translate-x-0.5 fill-current" />
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          className="flex h-7 items-center gap-[2.5px]"
          role="slider"
          aria-label="Ovozli xabar jarayoni"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
        >
          {bars.map((height, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => handleSeek(idx)}
              style={{ height: `${Math.max(20, height)}%` }}
              className={`w-[3px] flex-1 rounded-full transition-colors ${
                idx < activeBars ? barActiveClass : barIdleClass
              }`}
              aria-label={`${Math.round(((idx + 1) / BAR_COUNT) * 100)}%`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between text-[11px] opacity-80">
          <span>
            {isPlaying || currentTime > 0
              ? `${formatDuration(currentTime)} / ${formatDuration(duration)}`
              : formatDuration(duration)}
          </span>
          <button
            type="button"
            onClick={cycleSpeed}
            className="rounded px-1 py-0.5 text-[10px] font-semibold hover:bg-black/15"
            title="Tezlik"
          >
            {speed}x
          </button>
        </div>
      </div>
    </div>
  );
}
