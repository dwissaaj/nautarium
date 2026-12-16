
"use client";

import { Button, Switch, Typography } from "@heroui/react";
import { AudioLines, Minus, Plus } from "lucide-react";

interface SpeakerSettingsSectionProps {
  isEnabled: boolean;
  isManualCount: boolean;
  speakerCount: number;
  onManualCountChange: (value: boolean) => void;
  onSpeakerCountChange: (value: number) => void;
}

export default function SpeakerSettingsSection({
  isEnabled,
  isManualCount,
  speakerCount,
  onManualCountChange,
  onSpeakerCountChange,
}: SpeakerSettingsSectionProps) {
  return (
    <section
      className={`flex flex-col gap-3 border-t border-default-300 pt-4 ${
        !isEnabled ? "opacity-50" : ""
      }`}
    >
      <Typography className="font-sans font-semibold" type="h3">
        Speaker Settings
      </Typography>

      <Typography className="text-default-500" type="body">
        Choose how Nautarium should determine the number of speakers.
      </Typography>

      <div className="flex items-center justify-between gap-4 rounded-lg border border-default-300 p-3">
        <div className="flex flex-col gap-1">
          <Typography className="font-medium">
            Specify speaker count
          </Typography>

          <Typography className="text-default-500" type="body">
            {isManualCount
              ? "Set the expected number of speakers."
              : "Let the model automatically estimate the number of speakers."}
          </Typography>
        </div>

        <Switch
          isSelected={isManualCount}
          onChange={onManualCountChange}
          isDisabled={!isEnabled}
          aria-label="Specify speaker count"
        >
          <Switch.Content>
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
          </Switch.Content>
        </Switch>
      </div>

      {isManualCount ? (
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
                onSpeakerCountChange(Math.max(1, speakerCount - 1))
              }
              isDisabled={!isEnabled || speakerCount <= 1}
              aria-label="Decrease speaker count"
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
                onSpeakerCountChange(Math.min(20, speakerCount + 1))
              }
              isDisabled={!isEnabled || speakerCount >= 20}
              aria-label="Increase speaker count"
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-default-300 p-3">
          <AudioLines className="size-5 shrink-0 text-default-500" />

          <div className="flex flex-col">
            <Typography className="font-medium">
              Automatic speaker detection
            </Typography>

            <Typography className="text-default-500" type="body">
              The model will estimate the number of speakers.
            </Typography>
          </div>
        </div>
      )}
    </section>
  );
}
