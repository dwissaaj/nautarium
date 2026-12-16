"use client";

import { Button, Typography, Chip, Label, ProgressBar } from "@heroui/react";
import { Users } from "lucide-react";

import DiarizationModelSection from "./DiarizationSection";
import SpeakerSettingsSection from "./SpeakerSection";

import { useModel } from "@/app/lib/audio/handler/use-model-handler";

interface DiarizationRecognitionComponentProps {
  audioId: string | null;
}

export default function DiarizationRecognitionComponent({
  audioId,
}: DiarizationRecognitionComponentProps) {
  const {
    isLoadingModel,
    isModelLoaded,
    isDiarizing,
    isManualCount,
    setIsManualCount,
    speakerCount,
    setSpeakerCount,
    segments,
    loadModel,
    diarizeAudio,
  } = useModel(audioId);

  return (
    <div className="flex flex-col gap-5 border-t border-default-300 pt-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Typography className="font-sans" type="h2">
          Speaker Diarization
        </Typography>

        <Chip color={isModelLoaded ? "success" : "default"}>
          {isModelLoaded ? "Model ready" : "Not loaded"}
        </Chip>
      </div>

      <Typography className="font-sans text-default-500" type="body">
        Identify different speakers and determine when each speaker is talking.
      </Typography>

      {/* Section 1: Model */}
      <DiarizationModelSection
        isLoaded={isModelLoaded}
        isLoading={isLoadingModel}
        onLoad={loadModel}
      />

      {/* Section 2: Speaker Settings */}
      <SpeakerSettingsSection
        isEnabled={isModelLoaded}
        isManualCount={isManualCount}
        speakerCount={speakerCount}
        onManualCountChange={setIsManualCount}
        onSpeakerCountChange={setSpeakerCount}
      />

      {/* Action */}
      <div className="flex flex-col gap-3 border-t border-default-300 pt-4">
        <Button
          className="w-full"
          isDisabled={!isModelLoaded || !audioId || isDiarizing}
          onPress={diarizeAudio}
        >
          <Users className="size-4" />
          {isDiarizing ? "Identifying speakers..." : "Identify speakers"}
        </Button>

        {isDiarizing && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Typography className="text-default-500" type="body">
                Processing audio and identifying speakers...
              </Typography>

              <Typography className="text-default-500" type="body">
                Please wait
              </Typography>
            </div>

            <ProgressBar
              isIndeterminate
              aria-label="Loading"
              className="w-full"
            >
              <Label>Processing audio...</Label>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
        )}

        {/* Diarization results */}
        {!isDiarizing && segments.length > 0 && (
          <Typography className="text-default-500" type="body">
            {segments.length} diarization segments identified.
          </Typography>
        )}
      </div>
    </div>
  );
}
