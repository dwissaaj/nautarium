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

export const useAudioDrawerStore = create<AudioDrawerState>((set) => ({
  isOpen: false,

  openDrawer: () => set({ isOpen: true }),
  closeDrawer: () => set({ isOpen: false }),
  setOpen: (isOpen) => set({ isOpen }),
}));