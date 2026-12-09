"use client";

import { useState } from "react";
import { usePlayer } from "@/lib/playerStore";
import { PlayIcon, RadioIcon, ShieldIcon } from "@/components/icons";
import { Artwork } from "@/components/Artwork";
import { getRadio } from "@/lib/api";
import type { MuziiTrack } from "@/lib/api";
import { useCatalog } from "@/lib/hooks";
import { seedToGradient } from "@/lib/api";

const STATIONS = [
  { id: "st1", title: "Pure Focus", desc: "Downtempo instrumentals for deep work", color: "linear-gradient(135deg, #0f2027, #203a43, #2c5364)" },
  { id: "st2", title: "Sunny Mornings", desc: "Warm acoustic starts", color: "linear-gradient(135deg, #f6d365, #fda085)" },
  { id: "st3", title: "Midnight Synthwave", desc: "Retro beats, neon streets", color: "linear-gradient(135deg, #ee0979, #ff6a00)" },
  { id: "st4", title: "Chill Electronica", desc: "Laid-back beats & warm pads", color: "linear-gradient(135deg, #667eea, #764ba2)" },
  { id: "st5", title: "Indie Acoustic", desc: "Hand-picked singer-songwriters", color: "linear-gradient(135deg, #43e97b, #38f9d7)" },
  { id: "st6", title: "Neo-Soul Essentials", desc: "Smooth grooves and velvet voices", color: "linear-gradient(135deg, #f093fb, #f5576c)" },
];

export function RadioView() {
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const { tracks } = useCatalog();
  const [loadingStation, setLoadingStation] = useState<string | null>(null);

  const startStation = async (id: string, title: string) => {
    setLoadingStation(id);
    try {
      const radio = await getRadio(id);
      let seed: MuziiTrack[];
      if (radio && radio.length > 0) {
        seed = radio;
      } else if (tracks && tracks.length) {
        // Fallback: shuffled catalog
        seed = [...tracks].sort(() => Math.random() - 0.5).slice(0, 20);
      } else {
        seed = [];
      }
      if (seed.length === 0) return;
      setTracks(seed);
      play(seed, 0, `${title} Radio`);
    } finally {
      setLoadingStation(null);
    }
  };

  const startFromSong = async (t: MuziiTrack) => {
    setLoadingStation(t.id);
    try {
      let seed = (tracks ?? []).filter(x => x.id !== t.id).sort(() => Math.random() - 0.5).slice(0, 24);
      const full = [t, ...seed];
      setTracks(full);
      play(full, 0, `${t.title} Radio`);
    } finally {
      setLoadingStation(null);
    }
  };

  return (
    <div className="flex flex-col px-6 py-6 md:px-10 md:py-8">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#fa2d48] to-[#ff6a00]">
          <RadioIcon size={24} className="text-white" filled />
        </div>
        <div>
          <h1 className="text-3xl font-bold">Radio</h1>
          <p className="text-white/60">Endless stations, tuned to the mood you want.</p>
        </div>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-xl bg-white/[0.03] p-4">
        <ShieldIcon size={20} className="mt-0.5 text-[#30d158]" />
        <div>
          <div className="text-sm font-medium text-white">Ad-free radio — always</div>
          <p className="mt-0.5 text-xs text-white/60">The Cloudflare Worker strips audio ads and banners before they reach your device.</p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {STATIONS.map(st => (
          <button
            key={st.id}
            onClick={() => startStation(st.id, st.title)}
            disabled={loadingStation === st.id}
            className="group relative flex flex-col overflow-hidden rounded-2xl p-5 text-left text-white transition-transform hover:scale-[1.02] disabled:opacity-60"
            style={{ background: st.color, minHeight: 180 }}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs uppercase tracking-wider text-white/70">Station</div>
                <div className="mt-1 text-2xl font-bold">{st.title}</div>
                <div className="mt-1 text-sm text-white/80">{st.desc}</div>
              </div>
              <RadioIcon size={28} className="text-white/80" />
            </div>
            <div className="mt-auto flex items-center justify-between pt-6">
              <div className="flex -space-x-2">
                {(tracks ?? []).slice(0, 3).map((t) => (
                  <div key={t.id} className="h-8 w-8 rounded-full border-2 border-white/40" style={{ backgroundImage: `url(${t.artworkUrl})`, backgroundSize: "cover" }} />
                ))}
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black shadow-lg transition-transform group-hover:scale-110">
                <PlayIcon size={18} className="ml-0.5" />
              </div>
            </div>
          </button>
        ))}
      </div>

      <h2 className="mt-10 mb-4 text-xl font-bold">Start a station from a song</h2>
      <div className="rounded-xl bg-white/[0.03] p-2">
        {(tracks ?? []).slice(0, 8).map((t) => (
          <button
            key={t.id}
            onClick={() => startFromSong(t)}
            disabled={loadingStation === t.id}
            className="group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/5 disabled:opacity-60"
          >
            <Artwork src={t.artworkUrl} gradientSeed={t.gradientSeed} size={44} rounded="md" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium text-white">{t.title}</div>
              <div className="truncate text-sm text-white/60">{t.artist}</div>
            </div>
            <div className="opacity-0 transition-opacity group-hover:opacity-100">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#fa2d48] text-white">
                <PlayIcon size={16} />
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
