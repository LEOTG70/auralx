"use client";

import { useEffect, useRef } from "react";
import { usePlayer } from "@/lib/playerStore";
import { playableUrl } from "@/lib/api";

export function AudioController() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const isPlaying = usePlayer(s => s.isPlaying);
  const volume = usePlayer(s => s.volume);
  const currentIndex = usePlayer(s => s.currentIndex);
  const queue = usePlayer(s => s.queue);
  const tracksById = usePlayer(s => s.tracksById);
  const currentTime = usePlayer(s => s.currentTime);
  const repeat = usePlayer(s => s.repeat);
  const setCurrentTime = usePlayer(s => s.setCurrentTime);
  const setDuration = usePlayer(s => s.setDuration);
  const setIsPlaying = usePlayer(s => s.setIsPlaying);
  const next = usePlayer(s => s.next);
  const getCurrentTrack = usePlayer(s => s.getCurrentTrack);

  const currentTrack = getCurrentTrack();
  const currentTrackId = currentTrack?.id;
  const audioUrl = currentTrack ? playableUrl(currentTrack) : undefined;

  useEffect(() => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = "metadata";
      // Don't set crossOrigin for SoundHelix (they don't send CORS headers on 206),
      // but keep anonymous for everything else via the proxy which does.
      el.crossOrigin = null as any;
      audioRef.current = el;
    }
  }, []);

  // Load new track
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (audio.src !== audioUrl) {
      audio.src = audioUrl;
      audio.load();
    }
  }, [audioUrl, currentTrackId]);

  // Sync play/pause
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      const p = audio.play();
      if (p) p.catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [isPlaying, currentTrackId, setIsPlaying]);

  // Volume
  useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.volume = volume;
  }, [volume]);

  // Seek (from store -> audio)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Math.abs(audio.currentTime - currentTime) > 0.5) {
      audio.currentTime = currentTime;
    }
  }, [currentTime]);

  // Events
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || (currentTrack?.durationSec ?? 0));
    const onEnded = () => {
      if (repeat === "one") {
        audio.currentTime = 0;
        audio.play();
      } else {
        next();
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      // If we fail to play, skip to next track
      console.warn("Audio error on track, skipping", currentTrackId);
      next();
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("error", onError);
    };
  }, [setCurrentTime, setDuration, setIsPlaying, next, repeat, currentIndex, queue.length, currentTrackId, currentTrack?.durationSec]);

  return null;
}
