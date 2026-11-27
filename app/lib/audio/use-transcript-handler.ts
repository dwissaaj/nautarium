"use client";

import { useState, createElement } from "react";
import { toast } from "@heroui/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { ErrorCode } from "@/app/lib/error/error";
import { asrApi } from "./asr-api";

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
    code: 2000,
    describe: "An error occurred while processing audio.",
    errorLog: error instanceof Error ? error.message : String(error),
    location: "audio::asr::frontend",
    priority: "high",
    timestamp: Math.floor(Date.now() / 1000),
  };
}

export function useTranscriptHandler() {
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);

  const [transcription, setTranscription] = useState("");
  const [error, setError] = useState<ErrorCode | null>(null);
  const [audioPath, setAudioPath] = useState<string | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  async function loadModel() {
    setIsLoadingModel(true);
    setError(null);

    try {
      await asrApi.loadModel();
      setIsModelLoaded(true);

      toast("Whisper model loaded.", {
        description: "Ready to transcribe audio.",
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (err) {
      const normalizedError = normalizeError(err);
      setError(normalizedError);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });
    } finally {
      setIsLoadingModel(false);
    }
  }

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
  async function transcribe(audioPath: string, language?: string) {
    setIsTranscribing(true);
    setError(null);
    setTranscription("");

    try {
      const result = await asrApi.transcribe(audioPath, language);
      setTranscription(result);

      toast("Transcription completed.", {
        description: "Your audio has been transcribed successfully.",
        indicator: createElement(CheckCircle2),
        variant: "success",
      });

      return result;
    } catch (err) {
      const normalizedError = normalizeError(err);
      setError(normalizedError);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      return null;
    } finally {
      setIsTranscribing(false);
    }
  }

  return {
    isLoadingModel,
    isTranscribing,
    isModelLoaded,
    transcription,
    error,
    loadModel,
    transcribe,
    handleSelectAudio
  };
}
