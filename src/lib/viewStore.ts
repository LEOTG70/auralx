"use client";

import { create } from "zustand";

export type ViewType =
  | { name: "home" }
  | { name: "search" }
  | { name: "library" }
  | { name: "radio" }
  | { name: "jam"; roomCode?: string }
  | { name: "album"; id: string }
  | { name: "playlist"; id: string }
  | { name: "artist"; id: string }
  | { name: "liked" };

interface ViewState {
  view: ViewType;
  history: ViewType[];
  navigate: (v: ViewType) => void;
  back: () => void;
}

export const useView = create<ViewState>()((set, get) => ({
  view: { name: "home" },
  history: [],
  navigate: (v) => set((state) => ({
    view: v,
    history: [...state.history, state.view].slice(-30),
  })),
  back: () => set((state) => {
    if (state.history.length === 0) return { view: { name: "home" } };
    const last = state.history[state.history.length - 1]!;
    return { view: last, history: state.history.slice(0, -1) };
  }),
}));
