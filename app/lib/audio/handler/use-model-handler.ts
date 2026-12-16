"use client";

import type { DiarizationSegment } from "../audio.dto";

import { useState, createElement } from "react";
import { toast } from "@heroui/react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

import { diarizationApi } from "../api/diarization-api";

import { normalizeError, type ErrorCode } from "@/app/lib/error/error";

export function useModel(audioId: string | null) {
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isDiarizing, setIsDiarizing] = useState(false);

  const [isManualCount, setIsManualCount] = useState(false);
  const [speakerCount, setSpeakerCount] = useState(2);

  const [segments, setSegments] = useState<DiarizationSegment[]>([]);
  const [error, setError] = useState<ErrorCode | null>(null);

  async function loadModel() {
    if (isLoadingModel || isModelLoaded) return;

    setIsLoadingModel(true);
    setError(null);

    try {
      await diarizationApi.loadModel();

      setIsModelLoaded(true);

      toast("Diarization model loaded.", {
        description: "The speaker recognition model is ready.",
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (error) {
      const normalizedError = normalizeError(error);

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

  async function diarizeAudio() {
    if (!isModelLoaded || !audioId || isDiarizing) return;

    setIsDiarizing(true);
    setError(null);

    try {
      const result = await diarizationApi.diarize(
        audioId,
        isManualCount ? speakerCount : undefined,
      );

      setSegments(result);

      toast("Speaker diarization completed.", {
        description: `${result.length} segments identified.`,
        indicator: createElement(CheckCircle2),
        variant: "success",
      });

      return result;
    } catch (error) {
      const normalizedError = normalizeError(error);

      setError(normalizedError);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      return null;
    } finally {
      setIsDiarizing(false);
    }
  }

  return {
    isLoadingModel,
    isModelLoaded,
    isDiarizing,

    isManualCount,
    setIsManualCount,

    speakerCount,
    setSpeakerCount,

    segments,
    setSegments,

    error,

    loadModel,
    diarizeAudio,
  };
}
