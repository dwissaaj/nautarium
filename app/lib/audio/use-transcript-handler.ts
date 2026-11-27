"use client";

import { useState, createElement } from "react";
import { toast } from "@heroui/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import type { ErrorCode } from "@/app/lib/error/error";
import { asrApi } from "./asr-api";
import type { Transcription } from "./asr-api";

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

  const [transcription, setTranscription] =
    useState<Transcription | null>(null);

  const [error, setError] = useState<ErrorCode | null>(null);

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

  async function transcribe(audioId: string, language?: string) {
    if (!audioId || !isModelLoaded || isTranscribing) return null;

    setIsTranscribing(true);
    setError(null);
    setTranscription(null);

    try {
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
  };
}