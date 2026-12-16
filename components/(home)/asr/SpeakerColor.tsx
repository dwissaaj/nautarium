
"use client";

import {
  ColorArea,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  Label,
} from "@heroui/react";

interface ColorSpeakerProps {
  speakerLabel: string;
  color: string;
  onColorChange: (color: string) => void;
}

export default function ColorSpeaker({
  speakerLabel,
  color,
  onColorChange,
}: ColorSpeakerProps) {
  return (
    <ColorPicker
      value={color}
      onChange={(newColor) => onColorChange(newColor.toString("hex"))}
    >
      <ColorPicker.Trigger className="flex items-center gap-2">
        <ColorSwatch size="lg" />
        <Label>Pick color</Label>
      </ColorPicker.Trigger>

      <ColorPicker.Popover className="flex flex-col gap-3 p-3">
        <ColorArea
          aria-label={`${speakerLabel} color area`}
          className="max-w-full"
          colorSpace="hsb"
          xChannel="saturation"
          yChannel="brightness"
        >
          <ColorArea.Thumb />
        </ColorArea>

        <ColorSlider
          aria-label={`${speakerLabel} hue`}
          channel="hue"
          className="gap-1 px-1"
          colorSpace="hsb"
        >
          <Label>Hue</Label>
          <ColorSlider.Output />
          <ColorSlider.Track>
            <ColorSlider.Thumb />
          </ColorSlider.Track>
        </ColorSlider>
      </ColorPicker.Popover>
    </ColorPicker>
  );
}
