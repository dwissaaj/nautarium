
"use client";

import { useEffect, useState } from "react";
import { Button, Typography } from "@heroui/react";
import { Save } from "lucide-react";

import type { TranscriptResultSpeaker } from "@/app/lib/audio/audio.dto";

interface SpeakerManagementSectionProps {
  speakers: TranscriptResultSpeaker[];
  onUpdateSpeaker: (
    speakerId: string,
    displayName: string,
    color: string,
  ) => Promise<void>;
}

export default function SpeakerManagementSection({
  speakers,
  onUpdateSpeaker,
}: SpeakerManagementSectionProps) {
  const [speakerEdits, setSpeakerEdits] = useState<
    Record<string, { name: string; color: string }>
  >({});
  const [savingSpeaker, setSavingSpeaker] = useState<string | null>(null);

  useEffect(() => {
    setSpeakerEdits(
      Object.fromEntries(
        speakers.map((speaker) => [
          speaker.id,
          {
            name: speaker.name || speaker.label,
            color: speaker.color || "#3B82F6",
          },
        ]),
      ),
    );
  }, [speakers]);

  async function saveSpeaker(speakerId: string) {
    const edit = speakerEdits[speakerId];

    if (!edit || !edit.name.trim()) return;

    setSavingSpeaker(speakerId);

    try {
      await onUpdateSpeaker(
        speakerId,
        edit.name.trim(),
        edit.color,
      );
    } catch {
      // Error is handled by the parent component.
    } finally {
      setSavingSpeaker(null);
    }
  }

  return (
    <div className="flex flex-col gap-5 border-t border-default-300 pt-4">
      <div className="flex flex-col gap-1">
        <Typography type="h3">Manage Speakers</Typography>
        <Typography className="text-sm text-default-500" type="body">
          Change speaker names and colors.
        </Typography>
      </div>

      {speakers.length === 0 ? (
        <Typography className="text-sm text-default-500" type="body">
          No speakers found. Run diarization first.
        </Typography>
      ) : (
        <div className="flex flex-col gap-3">
          {speakers.map((speaker) => {
            const edit = speakerEdits[speaker.id];

            if (!edit) return null;

            return (
              <div
                key={speaker.id}
                className="flex flex-wrap items-end gap-3 rounded-lg border border-default-200 p-3"
              >
                <div className="flex min-w-24 flex-col gap-1">
                  <Typography className="text-xs text-default-500" type="body">
                    {speaker.label}
                  </Typography>

                  <input
                    aria-label={`${speaker.label} name`}
                    className="h-10 min-w-40 rounded-medium border border-default-300 bg-default-100 px-3 text-sm"
                    value={edit.name}
                    onChange={(event) =>
                      setSpeakerEdits((current) => ({
                        ...current,
                        [speaker.id]: {
                          ...edit,
                          name: event.target.value,
                        },
                      }))
                    }
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <Typography className="text-xs text-default-500" type="body">
                    Color
                  </Typography>

                  <input
                    aria-label={`${speaker.label} color`}
                    className="h-10 w-14 cursor-pointer rounded-medium border border-default-300 bg-default-100 p-1"
                    type="color"
                    value={edit.color}
                    onChange={(event) =>
                      setSpeakerEdits((current) => ({
                        ...current,
                        [speaker.id]: {
                          ...edit,
                          color: event.target.value,
                        },
                      }))
                    }
                  />
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                  isDisabled={
                    savingSpeaker === speaker.id ||
                    !edit.name.trim()
                  }
                  onPress={() => void saveSpeaker(speaker.id)}
                >
                  <Save className="size-4" />
                  {savingSpeaker === speaker.id ? "Saving..." : "Save"}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
