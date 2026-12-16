"use client";

import { Button, Typography } from "@heroui/react";
import { BrainCircuit } from "lucide-react";

interface DiarizationModelSectionProps {
  isLoading: boolean;
  isLoaded: boolean;
  onLoad: () => void;
}

export default function DiarizationModelSection({
  isLoading,
  isLoaded,
  onLoad,
}: DiarizationModelSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <Typography className="font-sans font-semibold" type="h3">
        Diarization Model
      </Typography>

      <Typography className="text-default-500" type="body">
        Load the speaker recognition model before configuring speaker settings.
      </Typography>

      <Button
        className="w-full"
        isDisabled={isLoading || isLoaded}
        variant="secondary"
        onPress={onLoad}
      >
        <BrainCircuit className="size-4" />

        {isLoading
          ? "Loading diarization model..."
          : isLoaded
            ? "Diarization model ready"
            : "Load diarization model"}
      </Button>
    </section>
  );
}
