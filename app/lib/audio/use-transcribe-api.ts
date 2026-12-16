
"use client";

import { useState, createElement } from "react";
import { toast } from "@heroui/react";
import { AlertCircle } from "lucide-react";

import type { ErrorCode } from "@/app/lib/error/error";
import { asrApi } from "./asr-api";

export interface TranscriptResultSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  speaker: string | null;
}

export interface TranscriptResultSpeaker {
  id: string;
  label: string;
  name: string;
  color: string;
}

export interface TranscriptResults {
  segments: TranscriptResultSegment[];
  speakers: TranscriptResultSpeaker[];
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
    describe: "Failed to retrieve transcript results.",
    errorLog: error instanceof Error ? error.message : String(error),
    location: "audio::asr::transcript_results",
    priority: "high",
    timestamp: Math.floor(Date.now() / 1000),
  };
}

export function useTranscribeResultsHandler() {
  const [isLoadingTranscriptResults, setIsLoadingTranscriptResults] =
    useState(false);

  const [transcriptResults, setTranscriptResults] =
    useState<TranscriptResults | null>(null);

  const [error, setError] = useState<ErrorCode | null>(null);

  async function loadTranscriptResults(audioId: string) {
    if (!audioId) {
      console.log("[ASR] No audio ID. Skipping transcript results retrieval.");
      setTranscriptResults(null);
      return null;
    }

    console.log("[ASR] Retrieving transcript results:", audioId);

    setIsLoadingTranscriptResults(true);
    setError(null);

    try {
      const result = await asrApi.getTranscriptResults(audioId);

      if (!result) {
        console.log("[ASR] No transcript results returned.");
        setTranscriptResults(null);
        return null;
      }

      console.log("[ASR] Transcript results response:", result);
      console.log("[ASR] Total segments:", result.segments.length);
      console.log("[ASR] Total speakers:", result.speakers.length);

      setTranscriptResults(result);

      return result;
    } catch (err) {
      console.error("[ASR] Transcript results retrieval failed:", err);

      const normalizedError = normalizeError(err);

      setError(normalizedError);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      return null;
    } finally {
      setIsLoadingTranscriptResults(false);
    }
  }

  return {
    transcriptResults,
    isLoadingTranscriptResults,
    error,
    loadTranscriptResults,
    setTranscriptResults,
  };
}
