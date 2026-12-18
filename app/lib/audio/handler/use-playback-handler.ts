
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createElement } from "react";
import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { toast } from "@heroui/react";
import { AlertCircle } from "lucide-react";

import { normalizeError } from "@/app/lib/response/error";
import { useAudioPlaybackStore } from "@/app/lib/audio/audio.state";

export default function useAudioPlayback(audioId: string | null) {
  const audioRef = useRef<HTMLAudioElement>(null);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  const setAudioElement = useAudioPlaybackStore(
    (state) => state.setAudioElement,
  );
  const setStoreCurrentTime = useAudioPlaybackStore(
    (state) => state.setCurrentTime,
  );
  const setStoreDuration = useAudioPlaybackStore(
    (state) => state.setDuration,
  );
  const setStoreIsPlaying = useAudioPlaybackStore(
    (state) => state.setIsPlaying,
  );

  const attachAudioElement = useCallback(
    (element: HTMLAudioElement | null) => {
      audioRef.current = element;
      setAudioElement(element);
    },
    [setAudioElement],
  );

  // Load original audio through the Rust backend.
  useEffect(() => {
    let cancelled = false;

    async function loadAudio() {
      setAudioUrl(null);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);

      setStoreCurrentTime(0);
      setStoreDuration(0);
      setStoreIsPlaying(false);

      if (!audioId) {
        setIsLoading(false);
        return;
      }

      setIsLoading(true);

      try {
        const path = await invoke<string>(
          "get_audio_playback_source",
          { audioId },
        );

        if (cancelled) return;

        setAudioUrl(convertFileSrc(path));
      } catch (error) {
        if (cancelled) return;

        const normalized = normalizeError(error);

        toast(normalized.describe, {
          description: `Error code: ${normalized.code}`,
          indicator: createElement(AlertCircle),
          variant: "danger",
        });
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadAudio();

    return () => {
      cancelled = true;
    };
  }, [
    audioId,
    setStoreCurrentTime,
    setStoreDuration,
    setStoreIsPlaying,
  ]);

  // Clear the shared audio element when the player unmounts.
  useEffect(() => {
    return () => {
      setAudioElement(null);
      setStoreCurrentTime(0);
      setStoreDuration(0);
      setStoreIsPlaying(false);
    };
  }, [
    setAudioElement,
    setStoreCurrentTime,
    setStoreDuration,
    setStoreIsPlaying,
  ]);

  const handleTimeUpdate = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    setCurrentTime(audio.currentTime);
    setStoreCurrentTime(audio.currentTime);
  }, [setStoreCurrentTime]);

  const handleLoadedMetadata = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const audioDuration = Number.isFinite(audio.duration)
      ? audio.duration
      : 0;

    setDuration(audioDuration);
    setStoreDuration(audioDuration);
  }, [setStoreDuration]);

  const handlePlay = useCallback(() => {
    setIsPlaying(true);
    setStoreIsPlaying(true);
  }, [setStoreIsPlaying]);

  const handlePause = useCallback(() => {
    setIsPlaying(false);
    setStoreIsPlaying(false);
  }, [setStoreIsPlaying]);

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
    setStoreIsPlaying(false);
  }, [setStoreIsPlaying]);

  const togglePlayback = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;

    try {
      if (audio.paused) {
        await audio.play();
      } else {
        audio.pause();
      }
    } catch (error) {
      toast("Unable to play audio.", {
        description: String(error),
        indicator: createElement(AlertCircle),
        variant: "danger",
      });
    }
  }, []);

  const handleSeek = useCallback(
    (value: number) => {
      const audio = audioRef.current;

      if (!audio || !Number.isFinite(value)) return;

      const nextTime = Math.max(
        0,
        Math.min(value, audio.duration || value),
      );

      audio.currentTime = nextTime;
      setCurrentTime(nextTime);
      setStoreCurrentTime(nextTime);
    },
    [setStoreCurrentTime],
  );

  const handleVolumeChange = useCallback(
    (value: number) => {
      const audio = audioRef.current;
      if (!audio || !Number.isFinite(value)) return;

      const nextVolume = Math.max(0, Math.min(value, 1));

      setVolume(nextVolume);
      audio.volume = nextVolume;
      audio.muted = nextVolume === 0;
      setIsMuted(nextVolume === 0);
    },
    [],
  );

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.muted = !audio.muted;
    setIsMuted(audio.muted);
  }, []);


  return {
    audioRef,
    audioUrl,
    isLoading,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    attachAudioElement,
    handleTimeUpdate,
    handleLoadedMetadata,
    handlePlay,
    handlePause,
    handleEnded,
    togglePlayback,
    handleSeek,
    handleVolumeChange,
    toggleMute,
  };
}

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "00:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}