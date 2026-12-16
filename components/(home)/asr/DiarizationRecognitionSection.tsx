"use client";

import { useState } from "react";
import { Button, Typography, Chip , Label, ProgressBar} from "@heroui/react";
import { Users } from "lucide-react";

import { diarizationApi } from "@/app/lib/audio/diarization-api";
import DiarizationModelSection from "./DiarizationSection";
import SpeakerSettingsSection from "./SpeakerSection";

interface DiarizationRecognitionComponentProps {
  audioId: string | null;
}

export default function DiarizationRecognitionComponent({
  audioId,
}: DiarizationRecognitionComponentProps) {
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isDiarizing, setIsDiarizing] = useState(false);

  const [isManualCount, setIsManualCount] = useState(false);
  const [speakerCount, setSpeakerCount] = useState(2);

  async function loadModel() {
    if (isLoadingModel || isModelLoaded) return;

    setIsLoadingModel(true);

    try {
      const response = await diarizationApi.loadModel();

      console.log("Diarization model:", response);
      setIsModelLoaded(true);
    } catch (error) {
      console.error("Failed to load diarization model:", error);
    } finally {
      setIsLoadingModel(false);
    }
  }

  async function diarizeAudio() {
    if (!isModelLoaded || !audioId || isDiarizing) return;

    setIsDiarizing(true);

    try {
      const segments = await diarizationApi.diarize(
        audioId,
        isManualCount ? speakerCount : undefined,
      );

      console.log("Diarization results:", segments);
    } catch (error) {
      console.error("Speaker diarization failed:", error);

      if (error instanceof Error) {
        console.error("Error name:", error.name);
        console.error("Error message:", error.message);
        console.error("Error stack:", error.stack);
      } else {
        console.error(
          "Error details:",
          JSON.stringify(error, Object.getOwnPropertyNames(Object(error)), 2),
        );
      }
    } finally {
      setIsDiarizing(false);
    }
  }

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
        isLoading={isLoadingModel}
        isLoaded={isModelLoaded}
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
          onPress={diarizeAudio}
          isDisabled={!isModelLoaded || !audioId || isDiarizing}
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

            <ProgressBar isIndeterminate aria-label="Loading" className="w-64">
      <Label>Process...Larger Audio longer the process</Label>
      <ProgressBar.Track>
        <ProgressBar.Fill />
      </ProgressBar.Track>
    </ProgressBar>
          </div>
        )}
      </div>
    </div>
  );
}