
"use client";

import { useEffect, useMemo, useState } from "react";
import { TranscriptResults, TranscriptResultSegment } from "../audio.dto";



export interface TranscriptSpeaker {
  id: string;
  label: string;
  name: string;
  color: string;
}

export const DEFAULT_COLORS = [
  "#3B82F6",
  "#EF4444",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
];

interface UseSpeakersProps {
  initialSpeakers: TranscriptSpeaker[];
  transcriptResults: TranscriptResults | null;
  displayedSegments: TranscriptResultSegment[];
  onSpeakersChange?: (speakers: TranscriptSpeaker[]) => void;
}

export function useSpeakers({
  initialSpeakers,
  transcriptResults,
  displayedSegments,
  onSpeakersChange,
}: UseSpeakersProps) {
  const [speakers, setSpeakers] =
    useState<TranscriptSpeaker[]>(initialSpeakers);

  useEffect(() => {
    if (!transcriptResults) return;

    const mappedSpeakers: TranscriptSpeaker[] =
      transcriptResults.speakers.map((speaker) => ({
        id: String(speaker.id),
        label: String(speaker.label),
        name: String(speaker.name || speaker.label),
        color: String(speaker.color || "#3B82F6"),
      }));

    setSpeakers(mappedSpeakers);
    onSpeakersChange?.(mappedSpeakers);
  }, [transcriptResults, onSpeakersChange]);

  const speakerMap = useMemo(
    () =>
      new Map<string, TranscriptSpeaker>(
        speakers.map((speaker) => [speaker.label, speaker]),
      ),
    [speakers],
  );

  const addMissingSpeakers = () => {
    const labels = [
      ...new Set(
        displayedSegments
          .map((segment) => segment.speaker)
          .filter((label): label is string => Boolean(label)),
      ),
    ];

    const existing = new Set(
      speakers.map((speaker) => speaker.label),
    );

    const missingSpeakers: TranscriptSpeaker[] = labels
      .filter((label) => !existing.has(label))
      .map((label, index) => ({
        id: label,
        label,
        name: label.replace("SPEAKER_", "Speaker "),
        color:
          DEFAULT_COLORS[
            (speakers.length + index) % DEFAULT_COLORS.length
          ],
      }));

    if (missingSpeakers.length === 0) return;

    const updated = [...speakers, ...missingSpeakers];

    setSpeakers(updated);
    onSpeakersChange?.(updated);
  };

  const updateSpeaker = (
    speakerLabel: string,
    updates: Partial<TranscriptSpeaker>,
  ) => {
    const updated = speakers.map((speaker) =>
      speaker.label === speakerLabel
        ? { ...speaker, ...updates }
        : speaker,
    );

    setSpeakers(updated);
    onSpeakersChange?.(updated);
  };

  return {
    speakers,
    setSpeakers,
    speakerMap,
    addMissingSpeakers,
    updateSpeaker,
  };
}
