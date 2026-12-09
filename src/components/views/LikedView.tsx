"use client";

import { usePlayer } from "@/lib/playerStore";
import { formatTime } from "@/lib/data";
import { TrackRow } from "@/components/TrackRow";
import { PlayIcon, PauseIcon, HeartIcon, ChevronLeftIcon } from "@/components/icons";
import { useView } from "@/lib/viewStore";
import { useCatalog } from "@/lib/hooks";

export function LikedView() {
  const likedIds = usePlayer(s => s.likedIds);
  const currentTrack = usePlayer(s => s.getCurrentTrack());
  const isPlaying = usePlayer(s => s.isPlaying);
  const play = usePlayer(s => s.play);
  const setTracks = usePlayer(s => s.setTracks);
  const back = useView(s => s.back);
  const { tracks } = useCatalog();

  const likedTracks = (tracks ?? []).filter(t => likedIds.includes(t.id));
  const isThisPlaying = isPlaying && !!currentTrack && likedTracks.some(t => t.id === currentTrack.id);
  const totalDuration = likedTracks.reduce((a, t) => a + (t.durationSec || 0), 0);
  const totalMinutes = Math.floor(totalDuration / 60);

  return (
    <div className="flex flex-col">
      <button
        onClick={back}
        className="md:hidden mx-6 mt-4 flex w-fit items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"
      >
        <ChevronLeftIcon size={16} /> Back
      </button>

      <div
        className="relative px-6 pb-6 pt-6 md:px-10 md:pt-10"
        style={{ background: "linear-gradient(180deg, rgba(250,45,72,0.35) 0%, transparent 100%)" }}
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-end">
          <div className="flex h-44 w-44 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#fa2d48] to-[#ff006e] shadow-2xl">
            <HeartIcon size={72} className="text-white" filled />
          </div>
          <div className="flex flex-col gap-4">
            <div className="text-sm font-medium uppercase tracking-wider text-white/70">Playlist</div>
            <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Liked Songs</h1>
            <div className="text-sm text-white/60">
              <span className="font-semibold text-white">You</span> · {likedTracks.length} songs{likedTracks.length > 0 && `, ${totalMinutes} min`}
            </div>
            <div className="mt-2 flex items-center gap-3">
              <button
                onClick={() => { setTracks(likedTracks); play(likedTracks, 0, "Liked Songs"); }}
                disabled={likedTracks.length === 0}
                className="flex h-12 items-center gap-2 rounded-full bg-[#fa2d48] px-6 font-semibold text-white shadow-lg hover:bg-[#ff3d58] disabled:opacity-40"
              >
                {isThisPlaying ? <PauseIcon size={20} /> : <PlayIcon size={20} className="ml-0.5" />}
                {isThisPlaying ? "Pause" : "Play"}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-4 pb-24 md:px-10">
        {likedTracks.length > 0 ? (
          <div className="rounded-xl bg-white/[0.02] p-2">
            {likedTracks.map((t, i) => (
              <TrackRow key={t.id} track={t} index={i} queueContext={likedIds} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-white/[0.03] p-10 text-center">
            <HeartIcon size={48} className="mx-auto mb-3 text-white/20" />
            <h3 className="text-xl font-semibold">Songs you like will appear here</h3>
            <p className="mt-1 text-sm text-white/60">Tap the heart on any song to save it.</p>
          </div>
        )}
      </div>
    </div>
  );
}
