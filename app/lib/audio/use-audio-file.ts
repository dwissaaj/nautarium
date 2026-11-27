"use client";

import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "@heroui/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { createElement } from "react";
import { AudioFileState } from "./audio.state";

export function useAudioFile() {
  const [audioPath, setAudioPath] = useState<AudioFileState["audioPath"]>(null);
  const [isSelecting, setIsSelecting] =
    useState<AudioFileState["isSelecting"]>(false);

  async function handleSelectAudio() {
    setIsSelecting(true);

    try {
      const selectedFile = await open({
        title: "Select Audio File",
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Audio Files",
            extensions: ["wav", "mp3", "m4a", "flac", "ogg"],
          },
        ],
      });

      if (!selectedFile || Array.isArray(selectedFile)) {
        return;
      }

      setAudioPath(selectedFile);

      toast("Audio file selected.", {
        description: selectedFile.split("/").pop(),
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (error) {
      toast("Failed to select audio file.", {
        description: error instanceof Error ? error.message : String(error),
        indicator: createElement(AlertCircle),
        variant: "danger",
      });
    } finally {
      setIsSelecting(false);
    }
  }

  function clearAudioFile() {
    setAudioPath(null);
  }

  return {
    audioPath,
    isSelecting,
    handleSelectAudio,
    clearAudioFile,
  };
}
