
"use client";

import { invoke } from "@tauri-apps/api/core";
import { useState, createElement } from "react";
import { toast } from "@heroui/react";
import { AlertCircle } from "lucide-react";

import type { ErrorCode } from "@/app/lib/error/error";
import { asrApi } from "./asr-api";

// ==========================================
// DIARIZATION API
// ==========================================

export interface DiarizationSegment {
  start: number;
  end: number;
  speaker: string;
}

export const diarizationApi = {
  loadModel(): Promise<string> {
    return invoke("load_diarization_model");
  },

  diarize(
    audioId: string,
    numSpeakers?: number,
  ): Promise<DiarizationSegment[]> {
    return invoke("diarize_audio", {
      audioId,
      numSpeakers: numSpeakers ?? null,
    });
  },
};

// ==========================================
// TRANSCRIPT RESULTS TYPES
// ==========================================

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

// ==========================================
// ERROR NORMALIZATION
// ==========================================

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

// ==========================================
// TRANSCRIPT RESULTS HANDLER
// ==========================================

export function useTranscriptResultsHandler() {
  const [transcriptResults, setTranscriptResults] =
    useState<TranscriptResults | null>(null);

  const [isLoadingTranscriptResults, setIsLoadingTranscriptResults] =
    useState(false);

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
