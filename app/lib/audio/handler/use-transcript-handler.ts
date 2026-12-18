"use client";

import type {
  Transcription,
  TranscriptionLog,
  TranscriptionProgressEvent,
} from "../audio.dto";

import { useState, createElement } from "react";
import { listen } from "@tauri-apps/api/event";
import { toast } from "@heroui/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { asrApi } from "../api/asr-api";

import { normalizeError, type ErrorResponse } from "@/app/lib/response/error";

export function useTranscriptHandler() {
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isLoadingTranscription, setIsLoadingTranscription] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);

  const [transcription, setTranscription] = useState<Transcription | null>(
    null,
  );

  const [progressLogs, setProgressLogs] = useState<TranscriptionLog[]>([]);
  const [error, setError] = useState<ErrorResponse | null>(null);

  async function loadModel() {
    if (isLoadingModel || isModelLoaded) return;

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

  async function loadTranscription(audioId: string) {
    if (!audioId) {
      setTranscription(null);

      return null;
    }

    setIsLoadingTranscription(true);
    setError(null);

    try {
      const result = await asrApi.getTranscription(audioId);

      setTranscription(result);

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
      setIsLoadingTranscription(false);
    }
  }

  async function transcribe(audioId: string, language?: string) {
    if (!audioId || !isModelLoaded || isTranscribing) {
      return null;
    }

    setIsTranscribing(true);
    setError(null);
    setProgressLogs([]);

    let unlisten: (() => void) | undefined;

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
        },
      );

      const result = await asrApi.transcribe(audioId, language);

      setTranscription(result);

      toast("Transcription completed.", {
        description: "Your transcript has been saved to the project.",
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
