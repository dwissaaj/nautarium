import { create } from "zustand";

export interface AudioFileState {
  audioPath: string | null;
  isSelecting: boolean;
}

interface AudioDrawerState {
  isOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  setOpen: (isOpen: boolean) => void;
}

interface AudioPlaybackState {
  audioElement: HTMLAudioElement | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;

  setAudioElement: (element: HTMLAudioElement | null) => void;
  setCurrentTime: (time: number) => void;
  setDuration: (duration: number) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  seekTo: (time: number) => void;
}

export const useAudioDrawerStore = create<AudioDrawerState>((set) => ({
  isOpen: false,

  openDrawer: () => set({ isOpen: true }),
  closeDrawer: () => set({ isOpen: false }),
  setOpen: (isOpen) => set({ isOpen }),
}));

export const useAudioPlaybackStore = create<AudioPlaybackState>((set, get) => ({
  audioElement: null,
  currentTime: 0,
  duration: 0,
  isPlaying: false,

  setAudioElement: (audioElement) => set({ audioElement }),

  setCurrentTime: (currentTime) => set({ currentTime }),

  setDuration: (duration) => set({ duration }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  seekTo: (time) => {
    const { audioElement } = get();

    if (!audioElement || !Number.isFinite(time)) return;

    audioElement.currentTime = Math.max(
      0,
      Math.min(time, audioElement.duration || time),
    );

    set({ currentTime: audioElement.currentTime });
  },
}));