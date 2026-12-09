"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { usePlayer } from "@/lib/playerStore";
import { XIcon, MoonIcon } from "./icons";

interface SleepTimerProps {
  onClose: () => void;
}

const PRESETS = [
  { label: "End of track", minutes: -1 },
  { label: "15 minutes", minutes: 15 },
  { label: "30 minutes", minutes: 30 },
  { label: "45 minutes", minutes: 45 },
  { label: "60 minutes", minutes: 60 },
];

export function SleepTimer({ onClose }: SleepTimerProps) {
  const [endAt, setEndAt] = useState<number | null>(null); // timestamp ms
  const [remaining, setRemaining] = useState<number | null>(null); // ms
  const getCurrentTrack = usePlayer(s => s.getCurrentTrack);
  const currentTime = usePlayer(s => s.currentTime);
  const duration = usePlayer(s => s.duration);
  const setIsPlaying = usePlayer(s => s.setIsPlaying);

  useEffect(() => {
    if (endAt === null) { setRemaining(null); return; }
    const tick = () => {
      const rem = endAt - Date.now();
      if (rem <= 0) {
        setIsPlaying(false);
        setEndAt(null);
        setRemaining(null);
        onClose();
        return;
      }
      setRemaining(rem);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [endAt, setIsPlaying, onClose]);

  const choose = (minutes: number) => {
    if (minutes === -1) {
      // end of track
      const remainingMs = Math.max(0, duration - currentTime) * 1000;
      setEndAt(Date.now() + remainingMs);
    } else {
      setEndAt(Date.now() + minutes * 60 * 1000);
    }
  };

  const cancel = () => {
    setEndAt(null);
    setRemaining(null);
  };

  const formatRemaining = (ms: number) => {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 fade-in" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-2xl bg-[#1c1c22] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white">
            <MoonIcon size={20} />
            <h3 className="text-lg font-semibold">Sleep Timer</h3>
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white">
            <XIcon size={18} />
          </button>
        </div>

        {remaining !== null ? (
          <div className="mt-6 text-center">
            <div className="text-sm text-white/60">Music will pause in</div>
            <div className="mt-2 text-4xl font-bold tabular-nums text-[#fa2d48]">{formatRemaining(remaining)}</div>
            <button
              onClick={cancel}
              className="mt-6 w-full rounded-lg bg-white/10 py-2.5 text-sm font-medium text-white hover:bg-white/20"
            >
              Cancel Timer
            </button>
            <p className="mt-3 text-xs text-white/50">
              Music pauses when time runs out. Tap the notification to resume.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-2">
            {PRESETS.map(p => (
              <button
                key={p.label}
                onClick={() => choose(p.minutes)}
                className="rounded-lg bg-white/5 px-4 py-3 text-left text-white transition-colors hover:bg-white/10"
              >
                {p.label}
              </button>
            ))}
            {!getCurrentTrack() && (
              <p className="mt-2 text-xs text-white/40">Start playing a song to use "End of track".</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
