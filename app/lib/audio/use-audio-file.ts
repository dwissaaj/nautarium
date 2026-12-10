
"use client";

import { useEffect, useState, createElement } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { toast } from "@heroui/react";
import {
  AlertCircle,
  CheckCircle2,
  Trash2,
} from "lucide-react";

import type { AudioFileState } from "./audio.state";
import type { ErrorCode } from "@/app/lib/error/error";

interface AudioFileMetadata {
  id: string;
  fileName: string;
  fileFormat: string | null;
  fileSize: number;
}

function normalizeError(error: unknown): ErrorCode {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    "describe" in error &&
    "priority" in error
  ) {
    return error as ErrorCode;
  }

  return {
    code: 3000,
    describe: "An error occurred while processing audio.",
    errorLog: error instanceof Error ? error.message : String(error),
    location: "audio::store::frontend",
    priority: "high",
    timestamp: Math.floor(Date.now() / 1000),
  };
}

export function useAudioFile() {
  const [audioPath, setAudioPath] =
    useState<AudioFileState["audioPath"]>(null);

  const [isSelecting, setIsSelecting] =
    useState<AudioFileState["isSelecting"]>(false);

  const [audioId, setAudioId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreAudioFile() {
      try {
        const savedAudio = await invoke<AudioFileMetadata | null>(
          "get_audio_file"
        );

        if (cancelled) return;

        if (savedAudio) {
          setAudioId(savedAudio.id);
          setAudioPath(savedAudio.fileName);
        } else {
          setAudioId(null);
          setAudioPath(null);
        }
      } catch (error) {
        if (cancelled) return;

        const normalizedError = normalizeError(error);

        toast(normalizedError.describe, {
          description: `Error code: ${normalizedError.code}`,
          indicator: createElement(AlertCircle),
          variant: "danger",
        });
      } finally {
        if (!cancelled) {
          setIsLoadingAudio(false);
        }
      }
    }

    restoreAudioFile();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSelectAudio() {
    if (
      audioId ||
      isSelecting ||
      isSaving ||
      isDeleting ||
      isLoadingAudio
    ) {
      return;
    }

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
      setIsSaving(true);

      const savedAudioId = await invoke<string>("store_audio_file", {
        audioPath: selectedFile,
      });

      setAudioId(savedAudioId);

      toast("Audio saved to project.", {
        description: selectedFile.split(/[\\/]/).pop(),
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (error) {
      setAudioPath(null);
      setAudioId(null);

      const normalizedError = normalizeError(error);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });
    } finally {
      setIsSelecting(false);
      setIsSaving(false);
    }
  }

  async function deleteAudioFile() {
    if (!audioId || isDeleting || isSaving) return;

    const confirmed = window.confirm(
      "Permanently delete this audio recording from your project? This action cannot be undone."
    );

    if (!confirmed) return;

    setIsDeleting(true);

    try {
      await invoke("delete_audio_file", { audioId });

      setAudioPath(null);
      setAudioId(null);

      toast("Audio deleted from project.", {
        indicator: createElement(Trash2),
        variant: "success",
      });
    } catch (error) {
      const normalizedError = normalizeError(error);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });
    } finally {
      setIsDeleting(false);
    }
  }

  function clearAudioFile() {
    setAudioPath(null);
    setAudioId(null);
  }

  return {
    audioPath,
    audioId,
    isSelecting,
    isSaving,
    isDeleting,
    isLoadingAudio,
    handleSelectAudio,
    deleteAudioFile,
    clearAudioFile,
  };
}
