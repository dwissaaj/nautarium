"use client";

import { Button, Typography, Chip, Label, ProgressBar } from "@heroui/react";
import { Users } from "lucide-react";

import DiarizationModelSection from "./DiarizationSection";
import SpeakerSettingsSection from "./SpeakerSection";
import { useState, useEffect, createElement } from "react";
import { useModel } from "@/app/lib/audio/handler/use-model-handler";

interface DiarizationRecognitionComponentProps {
  audioId: string | null;
  onDiarizingChange: (isDiarizing: boolean) => void;
}

export default function DiarizationRecognitionComponent({
  audioId,
  onDiarizingChange,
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
  useEffect(() => {
    onDiarizingChange(isDiarizing);
  }, [isDiarizing, onDiarizingChange]);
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
          {isDiarizing ? "Process Begin Please Wait" : "Begin Process"}
        </Button>

        {isDiarizing && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <Typography className="text-default-500" type="body">
                Identify Speaker, longer track more processing time
              </Typography>
            </div>

            <ProgressBar
              isIndeterminate
              aria-label="Loading"
              className="w-full"
            >
              <Label>Processing Track</Label>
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
