"use client";

import { useState, createElement } from "react";
import { listen } from "@tauri-apps/api/event";
import { toast } from "@heroui/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import type { ErrorCode } from "@/app/lib/error/error";
import { asrApi } from "./asr-api";
import type { Transcription } from "./asr-api";

export interface TranscriptionLog {
  audioId: string;
  stage: string;
  message: string;
  progress: number;
  timestamp: string;
}

interface TranscriptionProgressEvent {
  audioId: string;
  stage: string;
  message: string;
  progress: number;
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
  const [isLoadingTranscription, setIsLoadingTranscription] =
    useState(false);

  const [isModelLoaded, setIsModelLoaded] = useState(false);

  const [transcription, setTranscription] =
    useState<Transcription | null>(null);

  const [progressLogs, setProgressLogs] = useState<TranscriptionLog[]>([]);
  const [error, setError] = useState<ErrorCode | null>(null);

  async function loadModel() {
    if (isLoadingModel || isModelLoaded) return;

    console.log("[ASR] Loading Whisper model...");

    setIsLoadingModel(true);
    setError(null);

    try {
      await asrApi.loadModel();

      setIsModelLoaded(true);

      console.log("[ASR] Whisper model loaded successfully.");

      toast("Whisper model loaded.", {
        description: "Ready to transcribe audio.",
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (err) {
      console.error("[ASR] Model loading failed:", err);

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

  async function loadTranscription(audioId: string) {
    if (!audioId) {
      console.log("[ASR] No audio ID. Skipping transcript retrieval.");
      setTranscription(null);
      return null;
    }

    console.log("[ASR] Retrieving saved transcription:", audioId);

    setIsLoadingTranscription(true);
    setError(null);

    try {
      const result = await asrApi.getTranscription(audioId);

      console.log("[ASR] Saved transcription response:", result);
      console.log(
        "[ASR] Saved transcript length:",
        result?.text?.length ?? 0,
      );

      setTranscription(result);

      return result;
    } catch (err) {
      console.error("[ASR] Transcript retrieval failed:", err);

      const normalizedError = normalizeError(err);

      setError(normalizedError);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      return null;
    } finally {
      setIsLoadingTranscription(false);
    }
  }

  async function transcribe(audioId: string, language?: string) {
    if (!audioId || !isModelLoaded || isTranscribing) {
      console.warn("[ASR] Transcription skipped:", {
        audioId,
        isModelLoaded,
        isTranscribing,
      });

      return null;
    }

    console.log("[ASR] Starting transcription:", {
      audioId,
      language: language ?? "auto",
    });

    setIsTranscribing(true);
    setError(null);
    setProgressLogs([]);

    let unlisten: (() => void) | undefined;

    try {
      // Register the listener before invoking Rust so the first event
      // cannot be missed.
      try {
        unlisten = await listen<TranscriptionProgressEvent>(
          "transcription-progress",
          (event) => {
            const payload = event.payload;

            if (payload.audioId !== audioId) return;

            const log: TranscriptionLog = {
              ...payload,
              timestamp: new Date().toLocaleTimeString(),
            };

            setProgressLogs((previous) => [...previous, log]);

            console.log("[ASR] Progress:", payload.message);
          },
        );
      } catch (listenerError) {
        console.error(
          "[ASR] Could not register progress listener:",
          listenerError,
        );
      }

      const result = await asrApi.transcribe(audioId, language);

      console.log("[ASR] Transcription response:", result);
      console.log("[ASR] Transcript length:", result?.text?.length ?? 0);
      console.log(
        "[ASR] Transcript preview:",
        result?.text?.slice(0, 500) ?? "(empty)",
      );

      setTranscription(result);

      toast("Transcription completed.", {
        description: "Your transcript has been saved to the project.",
        indicator: createElement(CheckCircle2),
        variant: "success",
      });

      return result;
    } catch (err) {
      console.error("[ASR] Transcription failed:", err);

      const normalizedError = normalizeError(err);

      setError(normalizedError);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      return null;
    } finally {
      unlisten?.();
      setIsTranscribing(false);
    }
  }

  return {
    isLoadingModel,
    isTranscribing,
    isLoadingTranscription,
    isModelLoaded,
    transcription,
    progressLogs,
    error,
    loadModel,
    loadTranscription,
    transcribe,
  };
}