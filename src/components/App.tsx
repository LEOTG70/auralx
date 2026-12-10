"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListMusic, Search, X } from "lucide-react";
import { AudioEngine } from "@/lib/audio";
import { searchWorker, toTrack } from "@/lib/muzii";
import { searchITunes } from "@/lib/itunes";
import {
  effectiveSeconds,
  langLabel,
  type EdgeStatus,
  type Playlist,
  type Track,
} from "@/lib/types";
import Sidebar, { type SectionId } from "@/components/Sidebar";
import Home from "@/components/Home";
import NowPlaying, {
  type JamState,
  type RepeatMode,
  type SleepMode,
} from "@/components/NowPlaying";
import Sections, { InstallBanner, type InstallState } from "@/components/Sections";
import { EqBars, Logo, TrackRow, Visualizer, Wordmark } from "@/components/ui";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Props = {
  tracks: Track[];
  source: "worker" | "local";
  playlists: Playlist[];
  edge: EdgeStatus | null;
  radio: Track[];
  heroImage: string;
};

const EDGE_BASE = "https://muzii.mn-bots.workers.dev";

function mergeCatalog(remote: Track[], existing: Track[]): Track[] {
  const seen = new Set(remote.map((t) => t.key));
  return [...remote, ...existing.filter((t) => !seen.has(t.key))];
}

export default function App({ tracks, source, playlists, edge, radio, heroImage }: Props) {
  // The catalogue is live state: if the server could not reach the Muzii edge,
  // the browser reaches it directly so the feed is never a dummy list.
  const [catalog, setCatalog] = useState<Track[]>(tracks);
  const [catalogSource, setCatalogSource] = useState<"worker" | "local">(source);
  const [refreshing, setRefreshing] = useState(false);
  // tracks that arrive from search, playlists or a Jam room and are not in the
  // catalogue — they must still be playable, queueable and resolvable
  const [extra, setExtra] = useState<Track[]>([]);

  const byKey = useMemo(() => {
    const map = new Map<string, Track>();
    catalog.forEach((t) => map.set(t.key, t));
    extra.forEach((t) => {
      if (!map.has(t.key)) map.set(t.key, t);
    });
    return map;
  }, [catalog, extra]);

  const registerTracks = useCallback((list: Track[]) => {
    if (!list.length) return;
    setExtra((prev) => {
      const known = new Set(prev.map((t) => t.key));
      const incoming = list.filter((t) => t.key && !known.has(t.key));
      return incoming.length ? [...prev, ...incoming].slice(-300) : prev;
    });
  }, []);
  const queueBase = useMemo(() => {
    const seen = new Set<string>();
    return catalog
      .filter((t) => (seen.has(t.groupId) ? false : (seen.add(t.groupId), true)))
      .map((t) => t.key);
  }, [catalog]);

  /* ── playback state ───────────────────────────────────────────────── */
  const [engine, setEngine] = useState<AudioEngine | null>(null);
  const [queue, setQueue] = useState<string[]>(queueBase);
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [volume, setVolume] = useState(72);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [streaming, setStreaming] = useState(false);

  /* ── taste & feed state ───────────────────────────────────────────── */
  const [likes, setLikes] = useState<string[]>([]);
  const [dislikes, setDislikes] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>(["en", "hi", "te"]);
  const [recent, setRecent] = useState<{ key: string; at: number }[]>([]);

  /* ── features ─────────────────────────────────────────────────────── */
  const [sleep, setSleep] = useState<SleepMode>("off");
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [sleepNote, setSleepNote] = useState<string | null>(null);
  const [jam, setJam] = useState<JamState>(null);
  const [jamCodeInput, setJamCodeInput] = useState("");
  const [jamToken, setJamToken] = useState<string | null>(null);

  /* ── chrome ───────────────────────────────────────────────────────── */
  const [active, setActive] = useState<SectionId>("home");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [remoteHits, setRemoteHits] = useState<Track[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [installState, setInstallState] = useState<InstallState>("unsupported");
  const [toast, setToast] = useState<string | null>(null);

  const deviceIdRef = useRef("anonymous");
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamingRef = useRef(false);
  const playedRef = useRef<Set<string>>(new Set());
  const elapsedRef = useRef(0);
  const mainRef = useRef<HTMLElement | null>(null);
  const endHandlerRef = useRef<() => void>(() => {});

  const current = currentKey ? (byKey.get(currentKey) ?? null) : null;
  elapsedRef.current = elapsed;
  streamingRef.current = streaming;

  // which URL we are on for the current recording, and whether play() succeeded
  const sourceRef = useRef<{ key: string; list: string[]; index: number }>({
    key: "",
    list: [],
    index: 0,
  });
  const playingRef = useRef(false);
  playingRef.current = playing;

  /* ── synth engine ─────────────────────────────────────────────────── */
  useEffect(() => {
    const instance = new AudioEngine();
    setEngine(instance);
    // Mobile autoplay policy: unlock WebAudio on the first gesture anywhere,
    // so the first song tap already has a running AudioContext.
    const unlock = () => void instance.resume();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      instance.dispose();
    };
  }, []);

  /* ── streamed audio (Muzii edge) ──────────────────────────────────── */
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "auto";
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeAttribute("src");
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;

    // several routes to the same recording: the same-origin proxy first, then
    // the provider's own URL. The synth is the guaranteed-audible floor.
    const candidates: string[] = [];
    if (current.source === "worker") {
      // Vite port: talk directly to the Muzii edge (CORS *, range supported)
      // instead of the Next-only same-origin /api/stream proxy route.
      candidates.push(`${EDGE_BASE}/api/stream/${encodeURIComponent(current.key)}`);
    }
    if (current.streamUrl && /^https?:/.test(current.streamUrl)) {
      candidates.push(current.streamUrl);
    }

    if (sourceRef.current.key === current.key) {
      sourceRef.current.list = candidates;
    } else {
      sourceRef.current = { key: current.key, list: candidates, index: 0 };
    }

    if (candidates.length === 0) {
      audio.pause();
      setStreaming(false);
      return;
    }

    const src = candidates[Math.min(sourceRef.current.index, candidates.length - 1)];
    if (audio.getAttribute("src") !== src) {
      audio.src = src;
      audio.load();
    }
    audio.volume = volume / 100;

    if (playing) {
      const attempt = audio.play();
      if (attempt) {
        attempt
          .then(() => setStreaming(true))
          .catch(() => {
            setStreaming(false);
            setToast("Stream refused — AuralX is rendering this track itself");
          });
      }
    } else {
      audio.pause();
    }
  }, [current, playing, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const tryNextSource = (): boolean => {
      const s = sourceRef.current;
      if (s.index + 1 < s.list.length) {
        s.index += 1;
        audio.src = s.list[s.index];
        audio.load();
        if (playingRef.current) void audio.play().catch(() => setStreaming(false));
        setToast("That source failed — trying the next one");
        return true;
      }
      return false;
    };

    const onError = () => {
      if (!audio.getAttribute("src")) return;
      if (tryNextSource()) return;
      setStreaming(false);
      setToast("No stream available — the AuralX synth is rendering this track");
    };
    const onPlaying = () => setStreaming(true);
    const onStalled = () => {
      if (!playingRef.current) return;
      // Only a genuine remote stream may show edge-buffering; the synth/local
      // renderer has no network source, so an empty media element must not
      // raise this toast while the Web Audio engine is playing.
      if (!audio.currentSrc || !/^https?:/.test(audio.currentSrc)) return;
      setToast("Buffering from the edge…");
    };
    const onEnded = () => endHandlerRef.current();

    audio.addEventListener("error", onError);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("stalled", onStalled);
    audio.addEventListener("waiting", onStalled);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("error", onError);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("stalled", onStalled);
      audio.removeEventListener("waiting", onStalled);
      audio.removeEventListener("ended", onEnded);
    };
  }, []);

  // a stream that claims to play but never advances is worse than silence
  useEffect(() => {
    if (!playing || !streaming) return;
    const audio = audioRef.current;
    if (!audio) return;
    let lastTime = audio.currentTime;
    let stalls = 0;
    const id = setInterval(() => {
      const a = audioRef.current;
      if (!a) return;
      if (a.currentTime > lastTime + 0.05) {
        lastTime = a.currentTime;
        stalls = 0;
        return;
      }
      stalls += 1;
      if (stalls >= 3) {
        setStreaming(false);
        setToast("The stream stalled — the AuralX synth takes over so music keeps going");
      }
    }, 1000);
    return () => clearInterval(id);
  }, [playing, streaming]);

  /* the synth renders anything the edge cannot stream */
  useEffect(() => {
    if (!engine || !current) return;
    if (playing && !streaming) {
      void engine.play({
        bpm: current.bpm,
        root: current.root,
        scale: current.scale,
        mood: current.mood,
      });
    } else {
      engine.pause();
    }
  }, [engine, playing, current, streaming]);

  useEffect(() => {
    engine?.setVolume(volume / 100);
    const audio = audioRef.current;
    if (audio) audio.volume = volume / 100;
  }, [engine, volume]);

  /* ── clock ────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      const audio = audioRef.current;
      if (audio && streamingRef.current && !audio.paused && Number.isFinite(audio.currentTime)) {
        setElapsed(audio.currentTime);
      } else {
        setElapsed((e) => e + 0.25);
      }
    }, 250);
    return () => clearInterval(id);
  }, [playing]);

  /* ── device identity ──────────────────────────────────────────────── */
  // The original Next build mirrored taste/queue/position through /api/state
  // into Postgres. This portable build persists that same shape on-device via
  // the "auralx-state" mirror effect below, so no same-origin API is needed
  // and the installed PWA keeps its state with the screen off / offline.
  useEffect(() => {
    let id: string | null = null;
    try {
      id = localStorage.getItem("auralx-device");
      if (!id) {
        id = "dev-" + Math.random().toString(36).slice(2, 12);
        localStorage.setItem("auralx-device", id);
      }
    } catch {
      id = "dev-ephemeral";
    }
    deviceIdRef.current = id;
  }, []);

  /* ── device-local mirror (works even when the edge has no database) ── */
  useEffect(() => {
    try {
      const raw = localStorage.getItem("auralx-state");
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<{
        likes: string[];
        dislikes: string[];
        languages: string[];
        recent: { key: string; at: number }[];
        queue: string[];
        position: number;
        volume: number;
      }>;
      if (Array.isArray(saved.likes) && saved.likes.length) setLikes(saved.likes);
      if (Array.isArray(saved.dislikes) && saved.dislikes.length) setDislikes(saved.dislikes);
      if (Array.isArray(saved.languages) && saved.languages.length) setLanguages(saved.languages);
      if (Array.isArray(saved.recent) && saved.recent.length) setRecent(saved.recent);
      if (Array.isArray(saved.queue) && saved.queue.length) {
        setQueue(saved.queue);
        const start = saved.queue[0];
        if (start) {
          setCurrentKey(start);
          setElapsed(typeof saved.position === "number" ? saved.position : 0);
        }
      }
      if (typeof saved.volume === "number") setVolume(saved.volume);
    } catch {
      /* a corrupted mirror must never block playback */
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(
          "auralx-state",
          JSON.stringify({
            likes,
            dislikes,
            languages,
            recent,
            queue,
            position: Math.floor(elapsedRef.current),
            volume,
          })
        );
      } catch {
        /* private mode / quota — the server copy still applies */
      }
    }, 600);
    return () => clearTimeout(id);
  }, [likes, dislikes, languages, recent, queue, volume]);

  /* ── persist ──────────────────────────────────────────────────────── */
  // The portable build persists taste + queue + position + volume to
  // localStorage via the debounced "auralx-state" effect above (the same
  // on-device mirror the original app used offline). The Next/Postgres
  // /api/state PUT is therefore intentionally absent here; the original
  // route is preserved in /upstream/auralx/src/app/api/state.
  const persist = useCallback(() => {
    /* on-device mirror is handled by the localStorage effect */
  }, []);

  useEffect(() => {
    const id = setTimeout(persist, 900);
    return () => clearTimeout(id);
  }, [persist]);

  useEffect(() => {
    const id = setInterval(persist, 20000);
    return () => clearInterval(id);
  }, [persist]);

  /* ── playback helpers ─────────────────────────────────────────────── */
  const markPlayed = useCallback((track: Track) => {
    playedRef.current.add(track.groupId);
  }, []);

  const playTrack = useCallback(
    (track: Track, keys?: string[]) => {
      // unlock WebAudio + the media element inside the tap itself
      void engine?.resume();
      void audioRef.current?.play().catch(() => {});
      const base = keys && keys.length ? keys : queue.length ? queue : queueBase;
      // a track from search or a Jam room joins its own queue, never vanishes from it
      const nextQueue = base.includes(track.key) ? base : [track.key, ...base];
      registerTracks([track]);
      setQueue(nextQueue);
      setCurrentKey(track.key);
      setElapsed(0);
      setPlaying(true);
      markPlayed(track);
      setSleepNote(null);
      setRecent((prev) =>
        [{ key: track.key, at: Date.now() }, ...prev.filter((r) => r.key !== track.key)].slice(0, 24)
      );
    },
    [queue, queueBase, markPlayed, engine, registerTracks]
  );

  const pickNextKey = useCallback(
    (direction: 1 | -1): string | null => {
      const list = queue.length ? queue : queueBase;
      const idx = Math.max(0, list.indexOf(currentKey ?? list[0]));
      let candidates = list
        .map((k, i) => ({ k, i }))
        .filter(({ k }) => {
          const t = byKey.get(k);
          // unresolvable keys are skipped, they must never stall the queue
          return t ? !playedRef.current.has(t.groupId) : false;
        });

      if (candidates.length === 0) {
        if (repeat === "one" && current) return current.key;
        if (repeat === "all") {
          playedRef.current.clear();
          candidates = list.map((k, i) => ({ k, i }));
        }
      }
      if (candidates.length === 0) return null;

      if (shuffle) return candidates[Math.floor(Math.random() * candidates.length)].k;

      const forward = candidates.filter((c) => c.i > idx);
      const backward = candidates.filter((c) => c.i < idx).reverse();
      const pool =
        direction === 1 ? (forward.length ? forward : candidates) : backward.length ? backward : candidates;
      return pool[0].k;
    },
    [queue, queueBase, currentKey, byKey, repeat, shuffle, current]
  );

  const goNext = useCallback(() => {
    const key = pickNextKey(1);
    const track = key ? byKey.get(key) : null;
    if (!track) {
      setPlaying(false);
      setSleepNote("Queue finished · nothing repeated this session");
      return;
    }
    playTrack(track);
  }, [pickNextKey, byKey, playTrack]);

  const goPrev = useCallback(() => {
    if (elapsedRef.current > 4) {
      const audio = audioRef.current;
      if (audio && streamingRef.current) audio.currentTime = 0;
      setElapsed(0);
      return;
    }
    const list = queue.length ? queue : queueBase;
    const idx = Math.max(0, list.indexOf(currentKey ?? list[0]));
    const prev = list[(idx - 1 + list.length) % list.length];
    const track = prev ? byKey.get(prev) : null;
    if (track) playTrack(track);
    else setElapsed(0);
  }, [queue, queueBase, currentKey, byKey, playTrack]);

  const togglePlay = useCallback(() => {
    void engine?.resume();
    if (!current) {
      const first = queueBase[0];
      const track = first ? byKey.get(first) : null;
      if (track) playTrack(track);
      return;
    }
    setPlaying((p) => !p);
  }, [current, queueBase, byKey, playTrack, engine]);

  const handleTrackEnd = useCallback(() => {
    if (repeat === "one" && current) {
      setElapsed(0);
      markPlayed(current);
      const audio = audioRef.current;
      if (audio && audio.getAttribute("src")) {
        audio.currentTime = 0;
        void audio.play().catch(() => {});
      } else {
        void engine?.play({
          bpm: current.bpm,
          root: current.root,
          scale: current.scale,
          mood: current.mood,
        });
      }
      return;
    }
    if (sleep === "track") {
      setPlaying(false);
      setSleep("off");
      setSleepEndsAt(null);
      setSleepNote("Sleep timer · paused at the end of the track");
      return;
    }
    goNext();
  }, [repeat, current, sleep, engine, goNext, markPlayed]);

  endHandlerRef.current = handleTrackEnd;

  useEffect(() => {
    if (!current || !playing) return;
    const measured = streaming ? audioRef.current?.duration : undefined;
    const length = effectiveSeconds(current, measured);
    if (elapsed >= length && elapsed > 1) handleTrackEnd();
  }, [elapsed, current, playing, streaming, handleTrackEnd]);

  /* ── taste ────────────────────────────────────────────────────────── */
  const toggleLike = useCallback((track: Track) => {
    setLikes((prev) =>
      prev.includes(track.key) ? prev.filter((k) => k !== track.key) : [...prev, track.key]
    );
    setDislikes((prev) => prev.filter((k) => k !== track.key));
  }, []);

  const toggleDislike = useCallback((track: Track) => {
    setDislikes((prev) =>
      prev.includes(track.key) ? prev.filter((k) => k !== track.key) : [...prev, track.key]
    );
    setLikes((prev) => prev.filter((k) => k !== track.key));
  }, []);

  const toggleLanguage = useCallback((code: string) => {
    setLanguages((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
  }, []);

  /* ── sleep timer ──────────────────────────────────────────────────── */
  const applySleep = useCallback((mode: SleepMode) => {
    setSleep(mode);
    if (mode === "off") {
      setSleepEndsAt(null);
      setSleepNote(null);
      return;
    }
    if (mode === "track") {
      setSleepEndsAt(null);
      setSleepNote("Sleep timer · pauses at the end of this track");
      return;
    }
    setSleepEndsAt(Date.now() + Number(mode) * 60000);
    setSleepNote(`Sleep timer · ${mode} minutes, then pause`);
  }, []);

  useEffect(() => {
    if (!sleepEndsAt) return;
    const id = setInterval(() => {
      if (Date.now() >= sleepEndsAt) {
        setSleepEndsAt(null);
        setSleep("off");
        setPlaying(false);
        setSleepNote("Paused by the sleep timer · tap play to pick it back up");
      }
    }, 1000);
    return () => clearInterval(id);
  }, [sleepEndsAt]);

  /* ── jam (room codes come from the worker) ───────────────────────── */
  type RemoteJamRoom = {
    code?: string;
    hostName?: string;
    members?: string[];
    listeners?: number;
    currentTrack?: { id?: string; title?: string; artist?: string } | null;
  };

  const jamListeners = (room: RemoteJamRoom | null | undefined): number => {
    if (room && Array.isArray(room.members)) return Math.max(1, room.members.length);
    if (room && typeof room.listeners === "number") return Math.max(1, room.listeners);
    return 1;
  };

  /* ── jam — real rooms on the Muzii worker Durable Object ─────────── */
  const createJam = useCallback(async () => {
    try {
      const res = await fetch(`${EDGE_BASE}/api/jam`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        // The worker router reads `name` for the host member.
        body: JSON.stringify({ name: "AuralX Listener" }),
      });
      const data = (await res.json()) as { hostToken?: string; code?: string; state?: RemoteJamRoom } & RemoteJamRoom;
      const room: RemoteJamRoom | undefined = data.state ?? data;
      const code = data.code ?? room?.code;
      if (!res.ok || !code) {
        setToast("Could not start a room right now");
        return;
      }
      setJamToken(data.hostToken ?? null);
      setJam({
        code,
        name: room?.hostName ?? "AuralX Jam",
        listeners: jamListeners(room),
        trackKey: currentKey ?? room?.currentTrack?.id ?? "",
      });
      setToast(`Room ${code} started — share the code`);
    } catch {
      setToast("Offline · Jam needs a connection");
    }
  }, [currentKey]);

  const joinJam = useCallback(async () => {
    const code = jamCodeInput.trim().toUpperCase();
    // The hosted Muzii worker mints 5-character codes while the self-hosted
    // AuralX worker / local fallback use 6 — accept either (and a margin).
    if (code.length < 4 || code.length > 8) {
      setToast("Enter the room code (5–6 characters)");
      return;
    }
    try {
      // The Durable Object registers the guest at /api/jam/:code/join and
      // returns { token, state }. Fall back to a public GET poll otherwise.
      let room: RemoteJamRoom | null = null;
      const res = await fetch(`${EDGE_BASE}/api/jam/${encodeURIComponent(code)}/join`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Guest" }),
      });
      if (res.ok) {
        const data = (await res.json()) as { token?: string; state?: RemoteJamRoom } & RemoteJamRoom;
        room = data.state ?? (data.code ? data : null);
      }
      if (!room) {
        const get = await fetch(`${EDGE_BASE}/api/jam/${encodeURIComponent(code)}`);
        if (get.ok) room = (await get.json()) as RemoteJamRoom;
      }
      if (!room || !room.code) {
        setToast("No room with that code");
        return;
      }
      setJamToken(null);
      setJam({
        code: room.code ?? code,
        name: room.hostName ?? "AuralX Jam",
        listeners: jamListeners(room),
        trackKey: room.currentTrack?.id ?? "",
      });
      const sharedKey = room.currentTrack?.id ?? "";
      const shared = sharedKey ? byKey.get(sharedKey) : null;
      if (shared) playTrack(shared);
      setToast(`Joined ${room.code ?? code}`);
    } catch {
      setToast("Offline · Jam needs a connection");
    }
  }, [jamCodeInput, byKey, playTrack]);

  const leaveJam = useCallback(() => {
    // The Jam Durable Object prunes members after a short inactivity TTL;
    // leaving the room is therefore a local state change. The full host
    // sync / leave protocol and the Next proxy are preserved in
    // /upstream/auralx (src/app/api/jam and worker/src/jam.ts).
    if (jam) {
      setJam(null);
      setJamToken(null);
      setToast("Left the room");
      return;
    }
    setSleepNote(null);
  }, [jam]);

  // Poll the live Durable Object so the "{n} listening" count stays real and
  // a track the host has queued becomes resolvable in this client too. The
  // code (not the whole jam object) is the dependency so the 5s setState
  // refresh does not tear down and recreate the interval.
  const jamCode = jam?.code ?? null;
  useEffect(() => {
    if (!jamCode) return;
    let alive = true;
    const poll = async () => {
      try {
        const qs = jamToken ? `?token=${encodeURIComponent(jamToken)}` : "";
        const res = await fetch(`${EDGE_BASE}/api/jam/${encodeURIComponent(jamCode)}${qs}`);
        if (!res.ok || !alive) return;
        const room = (await res.json()) as {
          hostName?: string;
          members?: string[];
          currentTrack?: { id?: string } | null;
        };
        if (!alive) return;
        setJam((prev) =>
          prev
            ? {
                ...prev,
                name: room.hostName ?? prev.name,
                listeners: Array.isArray(room.members)
                  ? Math.max(1, room.members.length)
                  : prev.listeners,
                trackKey: room.currentTrack?.id ?? prev.trackKey,
              }
            : prev
        );
      } catch {
        /* a missed poll must never interrupt playback */
      }
    };
    void poll();
    const id = setInterval(() => void poll(), 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
    // jamToken is captured when the room is created/joined (batched with the
    // code) and only identifies this caller to the room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jamCode]);

  /* ── search: fast global previews (iTunes) + Muzii edge catalogue ──── */
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRemoteHits([]);
      setSearchLoading(false);
      return;
    }
    setSearchLoading(true);
    let alive = true;
    const id = setTimeout(() => {
      // Merge each source as it resolves, de-duplicating by track key.
      const merge = (incoming: Track[]) => {
        if (!alive || !incoming.length) return;
        setRemoteHits((prev) => {
          const seen = new Set(prev.map((t) => t.key));
          const fresh = incoming.filter((t) => !seen.has(t.key));
          return fresh.length ? [...prev, ...fresh] : prev;
        });
        registerTracks(incoming);
      };
      // Fast, reliable global catalogue with directly playable previews.
      void searchITunes(q)
        .then((list) => {
          merge(list);
          if (alive) setSearchLoading(false);
        })
        .catch(() => alive && setSearchLoading(false));
      // Muzii edge catalogue — full uploads when its providers are healthy;
      // can be slow/degraded, so its clean results append whenever they land.
      void searchWorker(q)
        .then((list) =>
          merge(
            list.filter(
              (t) => !/^sh-\d+$/i.test(t.key) && !/soundhelix\.com/i.test(t.streamUrl ?? "")
            )
          )
        )
        .catch(() => {});
    }, 260);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [query]);

  /* ── lock-screen + headset controls (background play) ─────────────── */
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    if (current) {
      ms.metadata = new MediaMetadata({
        title: current.title,
        artist: current.artist,
        album: current.album,
        artwork: current.cover
          ? [{ src: current.cover, sizes: "512x512", type: "image/jpeg" }]
          : [],
      });
    }
    ms.playbackState = playing ? "playing" : "paused";
    ms.setActionHandler("play", () => setPlaying(true));
    ms.setActionHandler("pause", () => setPlaying(false));
    ms.setActionHandler("previoustrack", () => keyHandlerRef.current.goPrev());
    ms.setActionHandler("nexttrack", () => keyHandlerRef.current.goNext());
    return () => {
      ms.setActionHandler("play", null);
      ms.setActionHandler("pause", null);
      ms.setActionHandler("previoustrack", null);
      ms.setActionHandler("nexttrack", null);
    };
  }, [current, playing]);

  /* ── native shell bridge (the Android app drives the player here) ─── */
  useEffect(() => {
    const api = {
      getState: () => {
        const track = currentKey ? (byKey.get(currentKey) ?? null) : null;
        return {
          title: track?.title ?? "",
          artist: track?.artist ?? "",
          key: currentKey ?? "",
          playing,
        };
      },
      command: (name: string) => {
        if (name === "toggle") keyHandlerRef.current.togglePlay();
        else if (name === "next") keyHandlerRef.current.goNext();
        else if (name === "prev") keyHandlerRef.current.goPrev();
        else if (name === "play") setPlaying(true);
        else if (name === "pause") setPlaying(false);
      },
    };
    const w = window as unknown as { auralx?: typeof api };
    w.auralx = api;
    return () => {
      delete w.auralx;
    };
  }, [currentKey, playing, byKey]);

  /* ── install + service worker ─────────────────────────────────────── */
  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

    setInstallState(standalone ? "installed" : isIOS ? "ios" : "unsupported");

    const onPrompt = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as BeforeInstallPromptEvent;
      setInstallState("available");
    };
    const onInstalled = () => {
      promptRef.current = null;
      setInstallState("installed");
      setToast("AuralX installed — look for the icon");
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const prompt = promptRef.current;
    if (prompt) {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === "accepted") setInstallState("installed");
      promptRef.current = null;
      return;
    }
    document.getElementById("install")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setToast(
      installState === "ios"
        ? "In Safari: Share → Add to Home Screen"
        : "Use your browser menu → Install app"
    );
  }, [installState]);

  /* ── navigation + shortcuts ───────────────────────────────────────── */
  const navigate = useCallback((id: SectionId) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const ids: SectionId[] = ["home", "top", "recent", "liked", "features", "install", "issues"];
    const onScroll = () => {
      let currentId: SectionId = "home";
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 160) currentId = id;
      });
      setActive(currentId);
    };
    main.addEventListener("scroll", onScroll, { passive: true });
    return () => main.removeEventListener("scroll", onScroll);
  }, []);

  const keyHandlerRef = useRef({ togglePlay, goNext, goPrev });
  keyHandlerRef.current = { togglePlay, goNext, goPrev };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        !!target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (event.key === "Escape") {
        setSearchOpen(false);
        setQueueOpen(false);
        return;
      }
      if (typing) return;
      if (event.key === "/") {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.code === "Space") {
        event.preventDefault();
        keyHandlerRef.current.togglePlay();
      } else if (event.shiftKey && event.key === "ArrowRight") {
        keyHandlerRef.current.goNext();
      } else if (event.shiftKey && event.key === "ArrowLeft") {
        keyHandlerRef.current.goPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(id);
  }, [toast]);

  /* ── reach the Muzii edge one way or another ─────────────────────── */
  const refreshCatalog = useCallback(async () => {
    setRefreshing(true);
    // 1. through our own API route (server-side, cached)
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" });
      const data = (await res.json()) as { source?: string; tracks?: Track[] };
      if (data?.source === "worker" && Array.isArray(data.tracks) && data.tracks.length) {
        setCatalog((prev) => mergeCatalog(data.tracks as Track[], prev));
        setCatalogSource("worker");
        setRefreshing(false);
        return;
      }
    } catch {
      /* fall through to the direct route */
    }
    // 2. straight from the browser to the worker (it sends CORS *)
    try {
      const res = await fetch(`${EDGE_BASE}/api/catalog`, {
        signal: AbortSignal.timeout(9000),
      });
      const raw = (await res.json()) as Record<string, unknown>[];
      if (Array.isArray(raw) && raw.length) {
        // Drop the worker's bundled `demo` provider fallback: generic
        // SoundHelix samples (ids `sh-*`) whose /api/stream/:id answers 502 and
        // whose direct MP3s are third-party-flaky. They used to hijack the top
        // of the feed and strand the player on a hanging stream. The curated,
        // synth-rendered catalogue leads until real JioSaavn/YouTube tracks return.
        const remote = raw
          .map((r) => toTrack(r as unknown as Parameters<typeof toTrack>[0]))
          .filter((t) => !/^sh-\d+$/i.test(t.key) && !/soundhelix\.com/i.test(t.streamUrl ?? ""));
        if (remote.length) {
          setCatalog((prev) => mergeCatalog(remote, prev));
          setCatalogSource("worker");
          setRefreshing(false);
          setToast("Live catalogue restored — straight from the Muzii edge");
          return;
        }
      }
    } catch {
      /* offline / timeout — the bundled catalogue still plays */
    }
    // Edge is reachable but only serving its offline demo (or timed out):
    // stay on the curated catalogue quietly instead of raising an error toast.
    setCatalogSource("local");
    setRefreshing(false);
  }, [setToast]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // playlist and radio tracks come from the worker with their own ids
  useEffect(() => {
    registerTracks([...playlists.flatMap((p) => p.tracks), ...radio]);
  }, [playlists, radio, registerTracks]);

  /* ── derived lists ────────────────────────────────────────────────── */
  const results = useMemo(() => {
    const q = query.trim();
    if (q.length < 1) return [];
    // Fold case, accents and separators so "Kagitha", "kagitha-kuruvi" and
    // "Kagitha Kuruvi" all match the same entry.
    const norm = (s: string) =>
      s
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9\u0900-\u097f\u0b80-\u0bff]+/g, "");
    const needle = norm(q);
    const local = catalog.filter((t) =>
      [t.title, t.artist, t.album, langLabel(t.language)].some((f) => norm(f).includes(needle))
    );
    const seen = new Set<string>();
    return [...remoteHits, ...local]
      .filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)))
      .slice(0, 40);
  }, [query, catalog, remoteHits]);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-ink">
      {bannerDismissed && installState !== "installed" ? null : (
        <InstallBanner
          installState={installState}
          onInstall={() => void install()}
          onDismiss={() => setBannerDismissed(true)}
        />
      )}

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-[248px] shrink-0 border-r border-line bg-panel/40 md:block">
          <Sidebar
            active={active}
            onNavigate={navigate}
            onSearch={() => setSearchOpen(true)}
            languages={languages}
            onToggleLanguage={toggleLanguage}
            onOpenQueue={() => setQueueOpen(true)}
            queueCount={queue.length}
            installed={installState === "installed"}
            edge={edge}
            source={catalogSource}
          />
        </aside>

        <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto">
          {/* mobile chrome */}
          <div className="sticky top-0 z-30 border-b border-line bg-ink/92 px-4 py-3 backdrop-blur-xl md:hidden">
            <div className="flex items-center gap-2">
              <Logo size={26} />
              <Wordmark className="text-[17px]" />
              <span
                className={`ml-1 rounded-full px-2 py-0.5 font-display text-[8px] uppercase tracking-[0.16em] ${
                  edge?.ok ? "bg-mint/15 text-mint" : "bg-amber/15 text-amber"
                }`}
              >
                {edge?.ok ? `edge · ${edge.adblock}` : "offline"}
              </span>
              <button
                onClick={() => setSearchOpen(true)}
                aria-label="Search"
                className="ml-auto rounded-full border border-line p-2 text-muted"
              >
                <Search size={15} />
              </button>
              <button
                onClick={() => setQueueOpen(true)}
                aria-label="Up next"
                className="rounded-full border border-line p-2 text-muted"
              >
                <ListMusic size={15} />
              </button>
            </div>
            <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  ["home", "Home"],
                  ["top", "Top songs"],
                  ["recent", "Recent"],
                  ["liked", "Liked"],
                  ["features", "What you get"],
                  ["install", "Install"],
                  ["issues", "Known issues"],
                ] as [SectionId, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => navigate(id)}
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                    active === id ? "border-mint/50 bg-mint/15 text-mint" : "border-line text-muted"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <Home
            tracks={catalog}
            refreshing={refreshing}
            onRefresh={() => void refreshCatalog()}
            heroImage={heroImage}
            engine={engine}
            currentKey={currentKey}
            playing={playing}
            likes={likes}
            dislikes={dislikes}
            recent={recent}
            languages={languages}
            playlists={playlists}
            radio={radio}
            edge={edge}
            source={catalogSource}
            onPlayTrack={(track) => playTrack(track, queueBase)}
            onPlayKeys={(keys) => {
              const first = keys[0];
              const track = first ? byKey.get(first) : null;
              if (track) playTrack(track, keys);
            }}
            onLike={toggleLike}
            onDislike={toggleDislike}
            onInstall={() => void install()}
          />
          <Sections installState={installState} onInstall={() => void install()} />
        </main>
      </div>

      <NowPlaying
        engine={engine}
        current={current}
        playing={playing}
        streaming={streaming}
        elapsed={elapsed}
        volume={volume}
        shuffle={shuffle}
        repeat={repeat}
        liked={!!current && likes.includes(current.key)}
        disliked={!!current && dislikes.includes(current.key)}
        sleep={sleep}
        sleepEndsAt={sleepEndsAt}
        sleepNote={sleepNote}
        jam={jam}
        jamCodeInput={jamCodeInput}
        onJamCodeInput={setJamCodeInput}
        onToggle={togglePlay}
        onNext={goNext}
        onPrev={goPrev}
        onSeek={(v) => {
          const audio = audioRef.current;
          if (audio && streamingRef.current) audio.currentTime = v;
          setElapsed(v);
        }}
        onVolume={setVolume}
        onShuffle={() => {
          if (shuffle) {
            setShuffle(false);
            setQueue(queueBase);
          } else {
            setShuffle(true);
            const shuffled = [...queue];
            for (let i = shuffled.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
            }
            setQueue(shuffled);
          }
        }}
        onRepeat={() => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off"))}
        onLike={() => current && toggleLike(current)}
        onDislike={() => current && toggleDislike(current)}
        onSleep={applySleep}
        onJamCreate={() => void createJam()}
        onJamJoin={() => void joinJam()}
        onJamLeave={leaveJam}
        onOpenQueue={() => setQueueOpen((v) => !v)}
      />

      {queueOpen && (
        <QueueDrawer
          queue={queue}
          byKey={byKey}
          currentKey={currentKey}
          playing={playing}
          onClose={() => setQueueOpen(false)}
          onPlay={(track) => playTrack(track, queue)}
          onClearPlayed={() => {
            playedRef.current.clear();
            setToast("Session history cleared — everything can play again");
          }}
        />
      )}

      {searchOpen && (
        <SearchOverlay
          query={query}
          setQuery={setQuery}
          results={results}
          searching={searchLoading}
          onClose={() => setSearchOpen(false)}
          onPlay={(track) => {
            const keys = results.map((t) => t.key);
            playTrack(track, keys);
            setSearchOpen(false);
          }}
          likes={likes}
          dislikes={dislikes}
          onLike={toggleLike}
          onDislike={toggleDislike}
          currentKey={currentKey}
          playing={playing}
        />
      )}

      {toast && (
        <div className="fixed bottom-28 left-1/2 z-[70] -translate-x-1/2 rounded-full border border-line bg-raised px-4 py-2 text-[12px] font-semibold text-text shadow-2xl shadow-black/50">
          {toast}
        </div>
      )}
    </div>
  );
}

/* ── queue drawer ────────────────────────────────────────────────────── */

function QueueDrawer({
  queue,
  byKey,
  currentKey,
  playing,
  onClose,
  onPlay,
  onClearPlayed,
}: {
  queue: string[];
  byKey: Map<string, Track>;
  currentKey: string | null;
  playing: boolean;
  onClose: () => void;
  onPlay: (track: Track) => void;
  onClearPlayed: () => void;
}) {
  const list = queue.map((k) => byKey.get(k)).filter((t): t is Track => !!t);
  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-ink/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-[400px] flex-col border-l border-line bg-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <ListMusic size={17} className="text-mint" />
          <div>
            <p className="label text-[9px]">Up next</p>
            <p className="text-[13px] font-bold">{list.length} tracks in the queue</p>
          </div>
          <button onClick={onClose} aria-label="Close queue" className="ml-auto text-muted hover:text-text">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {list.map((track, i) => (
            <TrackRow
              key={track.key}
              track={track}
              index={i}
              isCurrent={currentKey === track.key}
              isPlaying={playing}
              liked={false}
              disliked={false}
              onPlay={onPlay}
              onLike={() => {}}
              onDislike={() => {}}
              dense
            />
          ))}
        </div>

        <div className="border-t border-line p-4">
          <p className="text-[11px] leading-relaxed text-muted">
            Never repeats: songs already played this session are skipped when the queue moves
            on. Different uploads of one song count as one song.
          </p>
          <button
            onClick={onClearPlayed}
            className="mt-3 w-full rounded-full border border-line py-2 text-[11.5px] font-semibold text-muted hover:text-text"
          >
            Clear session history
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── search overlay ──────────────────────────────────────────────────── */

function SearchOverlay({
  query,
  setQuery,
  results,
  searching,
  onClose,
  onPlay,
  likes,
  dislikes,
  onLike,
  onDislike,
  currentKey,
  playing,
}: {
  query: string;
  setQuery: (v: string) => void;
  results: Track[];
  searching: boolean;
  onClose: () => void;
  onPlay: (track: Track) => void;
  likes: string[];
  dislikes: string[];
  onLike: (track: Track) => void;
  onDislike: (track: Track) => void;
  currentKey: string | null;
  playing: boolean;
}) {
  return (
    <div className="fixed inset-0 z-[65] bg-ink/85 backdrop-blur-xl" onClick={onClose}>
      <div
        className="mx-auto flex h-full w-full max-w-[760px] flex-col px-5 pt-16"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-panel px-4 py-3">
          <Search size={18} className="text-mint" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Songs, artists, albums, languages — search reaches everything"
            className="min-w-0 flex-1 bg-transparent text-[15px] text-text outline-none placeholder:text-muted/70"
          />
          <button onClick={onClose} aria-label="Close search" className="text-muted hover:text-text">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <p className="label text-[9px]">
            {searching
              ? "searching Muzii + global catalogue…"
              : query.trim()
                ? `${results.length} results · edge + global + local`
                : "across every upload"}
          </p>
          <span className="h-px flex-1 bg-line" />
          <Visualizer engine={null} active={playing} bars={18} className="h-5 w-28 opacity-50" />
        </div>

        <div className="mt-3 flex-1 space-y-0.5 overflow-y-auto pb-16">
          {results.map((track, i) => (
            <TrackRow
              key={track.key}
              track={track}
              index={i}
              isCurrent={currentKey === track.key}
              isPlaying={playing}
              liked={likes.includes(track.key)}
              disliked={dislikes.includes(track.key)}
              onPlay={onPlay}
              onLike={onLike}
              onDislike={onDislike}
            />
          ))}
          {query.trim() && results.length === 0 && !searching && (
            <div className="rounded-2xl border border-dashed border-line px-6 py-10 text-center">
              <EqBars active={false} tone="text-muted" />
              <p className="mt-4 text-[13px] text-muted">
                Nothing matches “{query}”. Search looks at every upload, in every language.
              </p>
            </div>
          )}
          {!query.trim() && (
            <p className="px-1 text-[12px] leading-relaxed text-muted">
              Search is proxied through the Muzii worker (<span className="num text-text">/api/search</span>
              ), so it reaches uploads that are not in your feed. Press{" "}
              <span className="num text-text">/</span> anywhere to search,{" "}
              <span className="num text-text">space</span> to play or pause.
            </p>
          )}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ink to-transparent" />
      </div>
    </div>
  );
}
