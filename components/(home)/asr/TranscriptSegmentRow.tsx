"use client";

import { useEffect, useState } from "react";

import {
  Select,
  ListBox,
} from "@heroui/react";

import type {
  TranscriptResultSegment,
  TranscriptResultSpeaker,
} from "@/app/lib/audio/audio.dto";

import { diarizationApi } from "@/app/lib/audio/api/diarization-api";

interface TranscriptSegmentRowProps {
  segment: TranscriptResultSegment;
  speakers: TranscriptResultSpeaker[];
  audioId?: string;
  onReload?: () => void;
}

export default function TranscriptSegmentRow({
  segment,
  speakers,
  audioId,
  onReload,
}: TranscriptSegmentRowProps) {
  const currentSpeaker = speakers.find(
    (speaker) => speaker.label === segment.speaker,
  );

  const [selectedSpeakerId, setSelectedSpeakerId] = useState(
    currentSpeaker?.id ?? "",
  );

  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSelectedSpeakerId(currentSpeaker?.id ?? "");
  }, [currentSpeaker?.id]);

  async function handleSpeakerChange(speakerId: string | null) {
    if (
      !audioId ||
      !segment.diarizationSegmentId ||
      !speakerId ||
      speakerId === selectedSpeakerId ||
      isSaving
    ) {
      return;
    }

    const previousSpeakerId = selectedSpeakerId;

    setSelectedSpeakerId(speakerId);
    setIsSaving(true);

    try {
      await diarizationApi.reassignSpeaker(
        audioId,
        segment.diarizationSegmentId,
        speakerId,
      );

      onReload?.();
    } catch {
      setSelectedSpeakerId(previousSpeakerId);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Select
      aria-label="Assign speaker"
      className="min-w-36"
      value={selectedSpeakerId || null}
      onChange={(key) =>
        void handleSpeakerChange(
          key == null ? null : String(key),
        )
      }
      isDisabled={
        !audioId ||
        !segment.diarizationSegmentId ||
        isSaving
      }
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>

      <Select.Popover>
        <ListBox>
          {speakers.map((speaker) => (
            <ListBox.Item
              key={speaker.id}
              id={speaker.id}
              textValue={speaker.name || speaker.label}
            >
              <span className="flex items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{
                    backgroundColor: speaker.color,
                  }}
                />

                <span>
                  {speaker.name || speaker.label}
                </span>
              </span>

              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}