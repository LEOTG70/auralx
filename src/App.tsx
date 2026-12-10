import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ListMusic, Search, X } from "lucide-react";
import { AudioEngine } from "@/lib/audio";
import {
  getEdgeStatus,
  getWorkerPlaylists,
  getWorkerRadio,
  MUZII_BASE,
  searchWorker,
} from "@/lib/muzii";
import { getCatalog, HERO_IMAGE } from "@/lib/catalog";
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

const EDGE_BASE = MUZII_BASE;

function mergeCatalog(remote: Track[], existing: Track[]): Track[] {
  const seen = new Set(remote.map((t) => t.key));
  return [...remote, ...existing.filter((t) => !seen.has(t.key))];
}

export default function App() {
  const [catalog, setCatalog] = useState<Track[]>([]);
  const [catalogSource, setCatalogSource] = useState<"worker" | "local">("local");
  const [refreshing, setRefreshing] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [edge, setEdge] = useState<EdgeStatus | null>(null);
  const [radio, setRadio] = useState<Track[]>([]);
  const [extra, setExtra] = useState<Track[]>([]);

  // Initial load
  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const [cat, pl, ed, rad] = await Promise.allSettled([
          getCatalog(),
          getWorkerPlaylists(),
          getEdgeStatus(),
          getWorkerRadio(),
        ]);
        if (cancelled) return;
        if (cat.status === "fulfilled" && cat.value?.tracks?.length) {
          setCatalog(cat.value.tracks);
          setCatalogSource(cat.value.source);
        }
        if (pl.status === "fulfilled" && pl.value) {
          setPlaylists(pl.value);
        }
        if (ed.status === "fulfilled") {
          setEdge(ed.value);
        }
        if (rad.status === "fulfilled" && rad.value) {
          setRadio(rad.value);
        }
      } catch (e) {
        console.warn("[auralx] initial load error", e);
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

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
  const [queue, setQueue] = useState<string[]>([]);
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
    return () => instance.dispose();
  }, []);

  /* ── streamed audio (AuralX / JioSaavn CDN) ────────────────────────── */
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

    // Build candidates: direct high-speed CDN stream first, then worker proxy
    const candidates: string[] = [];
    if (current.streamUrl && /^https?:/.test(current.streamUrl)) {
      candidates.push(current.streamUrl);
    }
    candidates.push(`${EDGE_BASE}/api/stream/${encodeURIComponent(current.key)}`);
    candidates.push(`https://auralx.nxbots.workers.dev/api/stream/${encodeURIComponent(current.key)}`);

    const uniqueCandidates = [...new Set(candidates.filter(Boolean))];

    if (sourceRef.current.key === current.key) {
      sourceRef.current.list = uniqueCandidates;
    } else {
      sourceRef.current = { key: current.key, list: uniqueCandidates, index: 0 };
    }

    if (uniqueCandidates.length === 0) {
      audio.pause();
      setStreaming(false);
      return;
    }

    const src = uniqueCandidates[Math.min(sourceRef.current.index, uniqueCandidates.length - 1)];
    if (audio.getAttribute("src") !== src) {
      audio.src = src;
      audio.load();
    }
    audio.volume = volume / 100;

    if (playing) {
      const attempt = audio.play();
      if (attempt) {
        attempt
          .then(() => {
            setStreaming(true);
          })
          .catch(() => {
            // Autoplay policies or format change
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
        if (playingRef.current) {
          void audio
            .play()
            .then(() => setStreaming(true))
            .catch(() => {});
        }
        return true;
      }
      return false;
    };

    const onError = async () => {
      if (!audio.getAttribute("src")) return;
      if (tryNextSource()) return;

      // Last attempt: search live JioSaavn for the track title
      if (current && current.source === "local") {
        try {
          const hits = await searchWorker(current.title);
          if (hits.length > 0 && hits[0].streamUrl) {
            audio.src = hits[0].streamUrl;
            audio.load();
            if (playingRef.current) {
              await audio.play();
              setStreaming(true);
              return;
            }
          }
        } catch {}
      }

      setStreaming(false);
    };

    const onPlaying = () => setStreaming(true);
    const onEnded = () => endHandlerRef.current();

    audio.addEventListener("error", onError);
    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("ended", onEnded);
    return () => {
      audio.removeEventListener("error", onError);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("ended", onEnded);
    };
  }, [current]);

  // If stream stalls repeatedly, synth smoothly covers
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
      if (stalls >= 5) {
        setStreaming(false);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [playing, streaming]);

  /* synth renders only when edge stream is unavailable */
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

  /* ── state persistence ────────────────────────────────────────────── */
  useEffect(() => {
    try {
      let id = localStorage.getItem("auralx-device");
      if (!id) {
        id = "dev-" + Math.random().toString(36).slice(2, 12);
        localStorage.setItem("auralx-device", id);
      }
      deviceIdRef.current = id;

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
    } catch {}
  }, []);

  useEffect(() => {
    if (queue.length === 0 && queueBase.length > 0) {
      setQueue(queueBase);
      if (!currentKey && queueBase[0]) {
        setCurrentKey(queueBase[0]);
      }
    }
  }, [queue.length, queueBase, currentKey]);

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
      } catch {}
    }, 600);
    return () => clearTimeout(id);
  }, [likes, dislikes, languages, recent, queue, volume]);

  /* ── playback helpers ─────────────────────────────────────────────── */
  const markPlayed = useCallback((track: Track) => {
    playedRef.current.add(track.groupId);
  }, []);

  const playTrack = useCallback(
    (track: Track, keys?: string[]) => {
      void engine?.resume();
      void audioRef.current?.play().catch(() => {});
      const base = keys && keys.length ? keys : queue.length ? queue : queueBase;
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

  /* ── Jam rooms ────────────────────────────────────────────────────── */
  const readMembers = (room: Record<string, unknown> | undefined): number => {
    if (!room) return 1;
    const members = room.members;
    if (Array.isArray(members)) return Math.max(1, members.length);
    const listeners = room.listeners;
    return typeof listeners === "number" ? listeners : 1;
  };

  const createJam = useCallback(async () => {
    try {
      const res = await fetch(`${EDGE_BASE}/api/jam`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "create",
          device: deviceIdRef.current,
          name: "AuralX Jam",
          trackKey: currentKey ?? "",
          position: Math.floor(elapsedRef.current),
          playing,
        }),
      });
      const data = await res.json();
      if (!data.code) {
        setToast("Could not start a room right now");
        return;
      }
      setJamToken(data.hostToken ?? null);
      setJam({
        code: data.code,
        name: data.room?.name ?? "AuralX Jam",
        listeners: readMembers(data.room),
        trackKey: currentKey ?? "",
      });
      setToast(`Room ${data.code} started — share the code`);
    } catch {
      setToast("Offline · Jam needs a connection");
    }
  }, [currentKey, playing]);

  const joinJam = useCallback(async () => {
    const code = jamCodeInput.trim().toUpperCase();
    if (code.length !== 6) {
      setToast("A Jam code is six characters");
      return;
    }
    try {
      const res = await fetch(`${EDGE_BASE}/api/jam`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "join", code, device: deviceIdRef.current, name: "Guest" }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setToast(data.error ?? "No room with that code");
        return;
      }
      setJam({
        code,
        name: data.room?.hostName ?? "AuralX Jam",
        listeners: readMembers(data.room),
        trackKey: (data.room?.currentTrack?.id as string) ?? (data.room?.trackKey as string) ?? "",
      });
      const sharedKey = (data.room?.currentTrack?.id as string) ?? (data.room?.trackKey as string) ?? "";
      const shared = sharedKey ? byKey.get(sharedKey) : null;
      if (shared) playTrack(shared);
      setToast(`Joined ${code}`);
    } catch {
      setToast("Offline · Jam needs a connection");
    }
  }, [jamCodeInput, byKey, playTrack]);

  const leaveJam = useCallback(() => {
    if (jam) {
      void fetch(`${EDGE_BASE}/api/jam`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "join",
          code: jam.code,
          device: deviceIdRef.current,
          leave: true,
          hostToken: jamToken,
        }),
      }).catch(() => {});
      setJam(null);
      setJamToken(null);
      setToast("Left the room");
      return;
    }
    setSleepNote(null);
  }, [jam, jamToken]);

  useEffect(() => {
    if (!jam) return;
    const sync = () => {
      void fetch(`${EDGE_BASE}/api/jam/${jam.code}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          hostToken: jamToken,
          trackKey: currentKey ?? "",
          trackId: currentKey ?? "",
          position: Math.floor(elapsedRef.current),
          positionMs: Math.floor(elapsedRef.current * 1000),
          playing,
          active: playing,
        }),
      }).catch(() => {});
    };
    sync();
    const id = setInterval(sync, 10000);
    return () => clearInterval(id);
  }, [jam, jamToken, currentKey, playing]);

  /* ── search across worker ─────────────────────────────────────────── */
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRemoteHits([]);
      return;
    }
    const id = setTimeout(() => {
      searchWorker(q)
        .then((hits) => {
          setRemoteHits(hits);
          registerTracks(hits);
        })
        .catch(() => setRemoteHits([]));
    }, 200);
    return () => clearTimeout(id);
  }, [query, registerTracks]);

  /* ── media session (lockscreen & background play) ─────────────────── */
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

  /* ── Android shell bridge ─────────────────────────────────────────── */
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

  /* ── install prompt + service worker ──────────────────────────────── */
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

  /* ── refresh catalog ──────────────────────────────────────────────── */
  const refreshCatalog = useCallback(async () => {
    setRefreshing(true);
    try {
      const cat = await getCatalog();
      if (cat.tracks.length) {
        setCatalog((prev) => mergeCatalog(cat.tracks, prev));
        setCatalogSource(cat.source);
        setRefreshing(false);
        setToast("Live catalogue refreshed straight from the edge");
        return;
      }
    } catch {}
    setRefreshing(false);
  }, []);

  useEffect(() => {
    registerTracks([...playlists.flatMap((p) => p.tracks), ...radio]);
  }, [playlists, radio, registerTracks]);

  /* ── derived lists ────────────────────────────────────────────────── */
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const local = catalog.filter((t) =>
      [t.title, t.artist, t.album, langLabel(t.language)].some((f) => f.toLowerCase().includes(q))
    );
    const seen = new Set<string>();
    return [...remoteHits, ...local]
      .filter((t) => (seen.has(t.key) ? false : (seen.add(t.key), true)))
      .slice(0, 50);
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
                className="ml-auto rounded-full border border-line p-2 text-muted cursor-pointer"
              >
                <Search size={15} />
              </button>
              <button
                onClick={() => setQueueOpen(true)}
                aria-label="Up next"
                className="rounded-full border border-line p-2 text-muted cursor-pointer"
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
                  className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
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
            heroImage={HERO_IMAGE}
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
          searching={remoteHits.length === 0 && query.trim().length > 1}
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
          <button onClick={onClose} aria-label="Close queue" className="ml-auto text-muted hover:text-text cursor-pointer">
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
            className="mt-3 w-full rounded-full border border-line py-2 text-[11.5px] font-semibold text-muted hover:text-text cursor-pointer"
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
          <button onClick={onClose} aria-label="Close search" className="text-muted hover:text-text cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <p className="label text-[9px]">
            {searching
              ? "searching the edge…"
              : query.trim()
                ? `${results.length} results · high-definition audio`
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
              Search reaches every song and artist in full 320kbps audio. Press{" "}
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
