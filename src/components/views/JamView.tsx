"use client";

import { useState, useEffect } from "react";
import clsx from "clsx";
import { usePlayer } from "@/lib/playerStore";
import { formatTime } from "@/lib/data";
import { UsersIcon, PlayIcon as PlaySolid, ShareIcon, ChevronLeftIcon } from "@/components/icons";
import { useView } from "@/lib/viewStore";
import type { MuziiTrack } from "@/lib/api";
import { seedToGradient } from "@/lib/api";

function CopyIcon(p: any) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}
function CheckIcon(p: any) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
function UserPlusIcon(p: any) {
  return (
    <svg width={p.size || 16} height={p.size || 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="8.5" cy="7" r="4"/>
      <line x1="20" y1="8" x2="20" y2="14"/>
      <line x1="23" y1="11" x2="17" y2="11"/>
    </svg>
  );
}

function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

export function JamView({ initialCode }: { initialCode?: string }) {
  const [mode, setMode] = useState<"home" | "host" | "join">("home");
  const [roomCode, setRoomCode] = useState(initialCode || "");
  const [joinCode, setJoinCode] = useState("");
  const [members, setMembers] = useState<{ id: string; name: string; host?: boolean }[]>([
    { id: "me", name: "You", host: true },
  ]);
  const [copied, setCopied] = useState(false);
  const [chat, setChat] = useState<{ name: string; text: string }[]>([]);
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const currentTime = usePlayer(s => s.currentTime);
  const duration = usePlayer(s => s.duration);
  const back = useView(s => s.back);

  useEffect(() => {
    if (mode !== "host") return;
    const names = ["Alex", "Sam", "Jordan", "Riley"];
    const timeouts: NodeJS.Timeout[] = [];
    names.forEach((name, i) => {
      timeouts.push(setTimeout(() => {
        setMembers(prev => [...prev, { id: `user-${i}`, name }]);
        setChat(c => [...c, { name, text: "joined the room 🎉" }]);
      }, 1500 + i * 2500));
    });
    return () => timeouts.forEach(clearTimeout);
  }, [mode]);

  const hostRoom = () => {
    setRoomCode(generateRoomCode());
    setMode("host");
    setChat([{ name: "You", text: "started the Jam" }]);
  };

  const joinRoom = () => {
    if (joinCode.length >= 4) {
      setRoomCode(joinCode.toUpperCase());
      setMode("host");
      setChat([{ name: "You", text: "joined the Jam" }]);
      setMembers([
        { id: "host", name: "Host" },
        { id: "me", name: "You" },
      ]);
    }
  };

  const copyCode = async () => {
    try { await navigator.clipboard.writeText(roomCode); } catch {}
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (mode === "home") {
    return (
      <div className="flex flex-col px-6 py-6 md:px-10 md:py-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#fa2d48] to-[#ff6a00]">
            <UsersIcon size={24} className="text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Jam</h1>
            <p className="text-white/60">Listen together, perfectly in sync.</p>
          </div>
        </div>

        <div className="mt-8 max-w-xl rounded-2xl bg-white/[0.04] p-6">
          <div className="rounded-xl border border-white/10 p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-[#fa2d48]">
              <PlaySolid size={16} /> Start a Jam
            </div>
            <p className="text-white/70">Start a room from whatever is playing. Share the code. Everyone hears the same song, at the exact same second.</p>
            <button
              onClick={hostRoom}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-[#fa2d48] py-3 font-semibold text-white hover:bg-[#ff3d58]"
            >
              <PlaySolid size={18} /> Start room
            </button>
          </div>

          <div className="mt-4 rounded-xl border border-white/10 p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-white/70">
              <UserPlusIcon size={16} /> Join a Jam
            </div>
            <p className="text-white/70">Enter a code from a friend to join their session.</p>
            <div className="mt-3 flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter code"
                maxLength={6}
                className="flex-1 rounded-lg bg-white/10 px-4 py-3 text-center text-lg font-mono tracking-widest text-white placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#fa2d48]"
              />
              <button
                onClick={joinRoom}
                disabled={joinCode.length < 4}
                className="rounded-lg bg-white px-5 font-semibold text-black disabled:opacity-40"
              >
                Join
              </button>
            </div>
          </div>

          <p className="mt-4 text-xs text-white/40">
            Tip: Jams work across phones, laptops, and the Android app. Pause, skip, or add to queue — everyone stays in sync.
          </p>
        </div>
      </div>
    );
  }

  const track = currentTrack;
  const bg = track ? seedToGradient(track.gradientSeed) : "linear-gradient(135deg, #333, #0f0f14)";

  return (
    <div className="flex flex-col px-6 py-6 md:px-10 md:py-8">
      <button
        onClick={back}
        className="md:hidden mb-4 flex w-fit items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"
      >
        <ChevronLeftIcon size={16} /> Back
      </button>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-full bg-white/10 px-4 py-2 font-mono text-lg font-bold tracking-widest text-white">
              {roomCode}
            </div>
            <button
              onClick={copyCode}
              className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
            >
              {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
              {copied ? "Copied!" : "Copy code"}
            </button>
            <div className="flex items-center gap-2 text-sm text-white/60">
              <div className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
              Live · {members.length} listener{members.length !== 1 && "s"}
            </div>
          </div>

          <div className="mt-6 overflow-hidden rounded-2xl p-6" style={{ background: bg }}>
            {track ? (
              <div className="flex flex-col items-center gap-5 text-center md:flex-row md:items-center md:text-left md:gap-8">
                <div
                  className="aspect-square w-full max-w-[240px] overflow-hidden rounded-xl shadow-2xl"
                  style={{
                    backgroundImage: `url(${track.artworkUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundColor: "#333",
                  }}
                />
                <div className="flex-1">
                  <div className="text-xs uppercase tracking-widest text-white/80">Now playing for everyone</div>
                  <h2 className="mt-1 text-3xl font-bold">{track.title}</h2>
                  <p className="text-white/80">{track.artist} · {track.album}</p>
                  <div className="mt-4 flex items-center gap-2 text-sm text-white/80">
                    <span className="tabular-nums">{formatTime(currentTime)}</span>
                    <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/20">
                      <div
                        className="absolute inset-y-0 left-0 bg-white/80"
                        style={{ width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="tabular-nums">{formatTime(duration)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-white/80">
                <p className="text-lg font-medium text-white">Waiting for host to start music…</p>
                <p className="mt-1 text-sm">Play a song and everyone will hear it at the same time.</p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 lg:w-80">
          <div className="rounded-2xl bg-white/[0.04] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-semibold">Listeners</h3>
              <span className="text-xs text-white/50">{members.length}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {members.map(m => (
                <div key={m.id} className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm">
                  <div className={clsx(
                    "flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold",
                    m.host ? "bg-[#fa2d48]" : "bg-white/20"
                  )}>
                    {m.name[0]}
                  </div>
                  <span>{m.name}</span>
                  {m.host && <span className="text-[10px] uppercase text-white/60">host</span>}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.04] p-4">
            <h3 className="mb-2 font-semibold">Activity</h3>
            <div className="max-h-48 space-y-2 overflow-y-auto text-sm">
              {chat.length === 0 && <p className="text-white/40">No activity yet.</p>}
              {chat.map((c, i) => (
                <div key={i} className="text-white/70">
                  <span className="font-medium text-white">{c.name}</span> {c.text}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white/[0.04] p-4 text-sm text-white/60">
            <div className="flex items-center gap-2 font-medium text-white">
              <ShareIcon size={16} /> Share the code
            </div>
            <p className="mt-1 text-xs">Send {roomCode} to friends — they can join from web or the Android app. Zero login required.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
