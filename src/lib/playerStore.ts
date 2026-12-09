"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { MuziiTrack } from "./api";

export type RepeatMode = "off" | "all" | "one";

interface PlayerState {
  // Queue
  queue: string[]; // track ids
  currentIndex: number;
  history: string[]; // previously played (no repeats mid-session)
  tracksById: Record<string, MuziiTrack>; // cache for hydrated tracks

  // Playback
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  shuffle: boolean;
  repeat: RepeatMode;

  // Preferences
  likedIds: string[];
  dislikedIds: string[];
  languages: string[];

  // UI
  showFullPlayer: boolean;
  showInstallBanner: boolean;
  hasHydrated: boolean;

  sourceDescription?: string;
}

interface PlayerActions {
  // Playback
      play: (trackIds?: Array<string | MuziiTrack>, index?: number, sourceDescription?: string) => void;
      playTrack: (idOrTrack: string | MuziiTrack, sourceDescription?: string) => void;
      setTracks: (tracks: MuziiTrack[]) => void;
  togglePlay: () => void;
  next: () => void;
  previous: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  setShuffle: (v: boolean) => void;
  cycleRepeat: () => void;

  // Queue
  addToQueue: (id: string) => void;
  playNext: (id: string) => void;
  removeFromQueue: (index: number) => void;
  clearQueue: () => void;

  // Likes/dislikes
  toggleLike: (id: string) => void;
  dislike: (id: string) => void;
  toggleLanguage: (code: string) => void;

  // UI
  setShowFullPlayer: (v: boolean) => void;
  dismissInstallBanner: () => void;
  setCurrentTime: (t: number) => void;
  setDuration: (d: number) => void;
  setIsPlaying: (v: boolean) => void;
  hydrate: () => void;

  // Selectors
  getCurrentTrack: () => MuziiTrack | undefined;
  getQueueTracks: () => MuziiTrack[];
  isLiked: (id: string) => boolean;
}

const initialState: PlayerState = {
  queue: [],
  currentIndex: -1,
  history: [],
  tracksById: {},
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  shuffle: false,
  repeat: "off",
  likedIds: [],
  dislikedIds: [],
  languages: ["en"],
  showFullPlayer: false,
  showInstallBanner: true,
  hasHydrated: false,
};

export const usePlayer = create<PlayerState & PlayerActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      setTracks: (tracks) => {
        const map = { ...get().tracksById };
        for (const t of tracks) map[t.id] = t;
        set({ tracksById: map });
      },

      play: (input, index = 0, sourceDescription) => {
        const list = input ?? [];
        const ids: string[] = [];
        const tracksToAdd: MuziiTrack[] = [];
        for (const item of list) {
          if (typeof item === "string") {
            ids.push(item);
          } else {
            ids.push(item.id);
            tracksToAdd.push(item);
          }
        }
        if (tracksToAdd.length) get().setTracks(tracksToAdd);
        const safeIndex = ids.length ? Math.min(Math.max(0, index), ids.length - 1) : -1;
        set({
          queue: ids,
          currentIndex: safeIndex,
          history: ids.length ? [ids[safeIndex]!] : [],
          isPlaying: ids.length > 0,
          currentTime: 0,
          sourceDescription,
          showFullPlayer: false,
        });
      },

      playTrack: (input, sourceDescription) => {
        const s = get();
        const trackObj = typeof input === "string" ? undefined : input;
        const id = typeof input === "string" ? input : input.id;
        if (trackObj) s.setTracks([trackObj]);
        const existingIdx = s.queue.indexOf(id);
        if (existingIdx >= 0) {
          set({
            currentIndex: existingIdx,
            isPlaying: true,
            currentTime: 0,
            sourceDescription,
          });
          return;
        }
        const history = new Set(s.history);
        history.add(id);
        set({
          queue: [id],
          currentIndex: 0,
          history: Array.from(history),
          isPlaying: true,
          currentTime: 0,
          sourceDescription,
        });
      },

      togglePlay: () => {
        const s = get();
        if (s.currentIndex < 0 && s.queue.length === 0) {
          // Start with a default — views will populate before this is called.
          return;
        }
        set({ isPlaying: !s.isPlaying });
      },

      next: () => {
        const s = get();
        if (s.repeat === "one") {
          set({ currentTime: 0, isPlaying: true });
          return;
        }
        let nextIdx = s.currentIndex + 1;
        if (nextIdx >= s.queue.length) {
          if (s.repeat === "all") {
            nextIdx = 0;
          } else {
            set({ isPlaying: false });
            return;
          }
        }
        const nextId = s.queue[nextIdx];
        if (!nextId) { set({ isPlaying: false }); return; }
        const newHistory = [...s.history];
        if (!newHistory.includes(nextId)) newHistory.push(nextId);
        set({ currentIndex: nextIdx, currentTime: 0, isPlaying: true, history: newHistory });
      },

      previous: () => {
        const s = get();
        if (s.currentTime > 3) {
          set({ currentTime: 0 });
          return;
        }
        const prevIdx = Math.max(0, s.currentIndex - 1);
        set({ currentIndex: prevIdx, currentTime: 0, isPlaying: true });
      },

      seek: (time) => set({ currentTime: time }),
      setVolume: (vol) => set({ volume: Math.max(0, Math.min(1, vol)) }),
      setShuffle: (v) => set({ shuffle: v }),
      cycleRepeat: () => {
        const s = get();
        const order: RepeatMode[] = ["off", "all", "one"];
        const next = order[(order.indexOf(s.repeat) + 1) % order.length];
        set({ repeat: next });
      },

      addToQueue: (id) => {
        const s = get();
        set({ queue: [...s.queue, id] });
      },
      playNext: (id) => {
        const s = get();
        const idx = s.currentIndex;
        const newQueue = [...s.queue];
        newQueue.splice(idx + 1, 0, id);
        set({ queue: newQueue });
      },
      removeFromQueue: (index) => {
        const s = get();
        if (index < 0 || index >= s.queue.length) return;
        const newQueue = s.queue.filter((_, i) => i !== index);
        let newIndex = s.currentIndex;
        if (index < s.currentIndex) newIndex = Math.max(0, s.currentIndex - 1);
        else if (index === s.currentIndex) newIndex = Math.min(s.currentIndex, newQueue.length - 1);
        set({ queue: newQueue, currentIndex: newIndex });
      },
      clearQueue: () => set({ queue: [], currentIndex: -1, isPlaying: false, currentTime: 0 }),

      toggleLike: (id) => {
        const s = get();
        const liked = s.likedIds.includes(id);
        set({
          likedIds: liked ? s.likedIds.filter(x => x !== id) : [...s.likedIds, id],
          dislikedIds: s.dislikedIds.filter(x => x !== id),
        });
      },
      dislike: (id) => {
        const s = get();
        const disliked = s.dislikedIds.includes(id);
        const liked = s.likedIds.includes(id);
        set({
          dislikedIds: disliked ? s.dislikedIds.filter(x => x !== id) : [...s.dislikedIds, id],
          likedIds: liked ? s.likedIds.filter(x => x !== id) : s.likedIds,
        });
        if (s.getCurrentTrack()?.id === id && !disliked) {
          get().next();
        }
      },
      toggleLanguage: (code) => {
        const s = get();
        const has = s.languages.includes(code);
        set({ languages: has ? s.languages.filter(c => c !== code) : [...s.languages, code] });
      },

      setShowFullPlayer: (v) => set({ showFullPlayer: v }),
      dismissInstallBanner: () => set({ showInstallBanner: false }),
      setCurrentTime: (t) => set({ currentTime: t }),
      setDuration: (d) => set({ duration: d }),
      setIsPlaying: (v) => set({ isPlaying: v }),
      hydrate: () => set({ hasHydrated: true }),

      getCurrentTrack: () => {
        const s = get();
        if (s.currentIndex < 0 || s.currentIndex >= s.queue.length) return undefined;
        const id = s.queue[s.currentIndex]!;
        return s.tracksById[id];
      },
      getQueueTracks: () => {
        const s = get();
        return s.queue.map(id => s.tracksById[id]).filter(Boolean) as MuziiTrack[];
      },
      isLiked: (id) => get().likedIds.includes(id),
    }),
    {
      name: "auralx-player-v2",
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") {
          return { getItem: () => null, setItem: () => {}, removeItem: () => {} };
        }
        return window.localStorage;
      }),
      partialize: (state) => ({
        queue: state.queue,
        currentIndex: state.currentIndex,
        currentTime: state.currentTime,
        volume: state.volume,
        shuffle: state.shuffle,
        repeat: state.repeat,
        likedIds: state.likedIds,
        dislikedIds: state.dislikedIds,
        languages: state.languages,
        sourceDescription: state.sourceDescription,
        tracksById: state.tracksById,
      }),
      onRehydrateStorage: () => (state) => {
        state?.hydrate();
      },
    },
  ),
);
