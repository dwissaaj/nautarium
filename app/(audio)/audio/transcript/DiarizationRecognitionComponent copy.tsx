"use client";

import { useState } from "react";

import {
  Button,
  Typography,
  Chip,
} from "@heroui/react";

import {
  BrainCircuit,
  Users,
  Minus,
  Plus,
  AudioLines,
} from "lucide-react";

export default function DiarizationRecognitionComponent() {
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [isDiarizing, setIsDiarizing] = useState(false);

  const [speakerMode, setSpeakerMode] = useState<"auto" | "manual">("auto");
  const [speakerCount, setSpeakerCount] = useState(2);

  // Temporary UI simulation.
  // Replace with the Rust/Python command later.
  async function loadModel() {
    setIsLoadingModel(true);

    try {
      // TODO: Invoke Python diarization model loader.
      setIsModelLoaded(true);
    } finally {
      setIsLoadingModel(false);
    }
  }

  async function diarizeAudio() {
    if (!isModelLoaded) return;

    setIsDiarizing(true);

    try {
      // TODO: Invoke Rust command with audioId and speaker settings.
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

      {/* Model */}
      <div className="flex flex-col gap-3">
        <Typography className="font-sans font-semibold" type="h3">
          Diarization Model
        </Typography>

        <Button
          className="w-full"
          variant="secondary"
          onPress={loadModel}
          isDisabled={isLoadingModel || isModelLoaded}
        >
          <BrainCircuit className="size-4" />

          {isLoadingModel
            ? "Loading diarization model..."
            : isModelLoaded
              ? "Diarization model ready"
              : "Load diarization model"}
        </Button>
      </div>

      {/* Speaker settings */}
      <div className="flex flex-col gap-3 border-t border-default-300 pt-4">
        <Typography className="font-sans font-semibold" type="h3">
          Speaker Settings
        </Typography>

        <Typography className="font-sans text-default-500" type="body">
          Choose how Nautarium should determine the number of speakers.
        </Typography>

        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={speakerMode === "auto" ? "primary" : "secondary"}
            onPress={() => setSpeakerMode("auto")}
          >
            Automatic
          </Button>

          <Button
            variant={speakerMode === "manual" ? "primary" : "secondary"}
            onPress={() => setSpeakerMode("manual")}
          >
            Specify count
          </Button>
        </div>

        {speakerMode === "auto" ? (
          <div className="flex items-center gap-3 rounded-lg border border-default-300 p-3">
            <AudioLines className="size-5 text-default-500" />

            <div className="flex flex-col">
              <Typography className="font-medium">
                Automatic speaker detection
              </Typography>

              <Typography className="text-default-500" type="body">
                Let the model estimate the number of speakers.
              </Typography>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-lg border border-default-300 p-3">
            <div className="flex flex-col gap-1">
              <Typography className="font-medium">
                Expected speakers
              </Typography>

              <Typography className="text-default-500" type="body">
                Specify the number of speakers in the recording.
              </Typography>
            </div>

            <div className="flex items-center gap-3">
              <Button
                isIconOnly
                variant="secondary"
                size="sm"
                onPress={() =>
                  setSpeakerCount((count) => Math.max(1, count - 1))
                }
                isDisabled={speakerCount <= 1}
              >
                <Minus className="size-4" />
              </Button>

              <Typography className="font-semibold tabular-nums">
                {speakerCount}
              </Typography>

              <Button
                isIconOnly
                variant="secondary"
                size="sm"
                onPress={() =>
                  setSpeakerCount((count) => Math.min(20, count + 1))
                }
                isDisabled={speakerCount >= 20}
              >
                <Plus className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Action */}
      <div className="border-t border-default-300 pt-4">
        <Button
          className="w-full"
          onPress={diarizeAudio}
          isDisabled={!isModelLoaded || isDiarizing}
        >
          <Users className="size-4" />

          {isDiarizing
            ? "Identifying speakers..."
            : "Identify speakers"}
        </Button>
      </div>
    </div>
  );
}