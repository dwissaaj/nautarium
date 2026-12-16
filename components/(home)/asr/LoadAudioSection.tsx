
"use client";

import { Button, Chip, Typography } from "@heroui/react";
import { AudioLines, FolderOpen, Trash2 } from "lucide-react";

interface AudioLoadSectionProps {
  audioId: string | null;
  audioPath: string | null;
  isSelecting: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  isTranscribing: boolean;
  onSelectAudio: () => void;
  onDeleteAudio: () => Promise<void>;
  onAudioDeleted: () => void;
}

export default function AudioLoadSection({
  audioId,
  audioPath,
  isSelecting,
  isSaving,
  isDeleting,
  isTranscribing,
  onSelectAudio,
  onDeleteAudio,
  onAudioDeleted,
}: AudioLoadSectionProps) {
  const audioFileName = audioPath
    ? audioPath.split(/[\\/]/).pop()
    : null;

  async function handleDelete() {
    await onDeleteAudio();
    onAudioDeleted();
  }

  return (
    <div className="flex flex-col gap-4">
      <Typography type="h2">Load Audio</Typography>

      <Typography className="text-default-500" type="body">
        Select an audio recording to import into your project.
      </Typography>

      <Button
        className="w-full"
        onPress={onSelectAudio}
        isDisabled={
          Boolean(audioId) ||
          isSelecting ||
          isSaving ||
          isDeleting
        }
      >
        <FolderOpen className="size-4" />

        {audioId
          ? "Audio already loaded"
          : isSelecting
            ? "Selecting audio..."
            : isSaving
              ? "Saving to project..."
              : "Browse audio files"}
      </Button>

      <Typography type="h2">Selected Audio</Typography>

      {audioPath ? (
        <div className="flex flex-col gap-3 rounded-lg border border-default-300 p-3">
          <div className="flex min-w-0 items-center gap-2">
            <AudioLines className="size-5 shrink-0" />

            <Typography className="truncate">
              {audioFileName}
            </Typography>
          </div>

          {audioId ? (
            <Chip color="success">Saved to project</Chip>
          ) : (
            <Chip color="warning">Not saved</Chip>
          )}

          <Button
            className="w-full"
            variant="danger"
            onPress={handleDelete}
            isDisabled={
              !audioId ||
              isDeleting ||
              isSaving ||
              isTranscribing
            }
          >
            <Trash2 className="size-4" />

            {isDeleting
              ? "Deleting..."
              : "Delete from project"}
          </Button>
        </div>
      ) : (
        <Typography className="text-default-500">
          No audio selected.
        </Typography>
      )}
    </div>
  );
}
