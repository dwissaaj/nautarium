
"use client";

import { useCallback, useState } from "react";
import { createElement } from "react";
import { toast } from "@heroui/react";
import { AlertCircle } from "lucide-react";

import { asrApi } from "../api/asr-api";
import { TranscriptResults } from "../audio.dto";
import {
  normalizeError,
  type ErrorResponse,
} from "@/app/lib/response/error";

function showErrorToast(error: ErrorResponse) {
  toast(error.describe, {
    description: `Error code: ${error.code}`,
    indicator: createElement(AlertCircle),
    variant: "danger",
  });
}

export function useTranscribeResultsHandler() {
  const [isLoadingTranscriptResults, setIsLoadingTranscriptResults] =
    useState(false);

  const [transcriptResults, setTranscriptResults] =
    useState<TranscriptResults | null>(null);

  const [error, setError] = useState<ErrorResponse | null>(null);

  const loadTranscriptResults = useCallback(
    async (audioId: string): Promise<TranscriptResults | null> => {
      if (!audioId) {
        setTranscriptResults(null);
        setError(null);
        return null;
      }

      setIsLoadingTranscriptResults(true);
      setError(null);

      try {
        const result = await asrApi.getTranscriptResults(audioId);

        setTranscriptResults(result ?? null);

        return result;
      } catch (err) {
        const normalizedError = normalizeError(err, {
          code: 2000,
          describe: "Failed to retrieve transcript results.",
          location: "audio::asr::transcript_results",
          priority: "high",
        });

        setError(normalizedError);
        setTranscriptResults(null);

        showErrorToast(normalizedError);

        return null;
      } finally {
        setIsLoadingTranscriptResults(false);
      }
    },
    [],
  );

  return {
    transcriptResults,
    isLoadingTranscriptResults,
    error,
    loadTranscriptResults,
    setTranscriptResults,
  };
}
