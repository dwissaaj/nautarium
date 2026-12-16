"use client";

import {
  ColorArea,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  Label,
} from "@heroui/react";
export const DEFAULT_COLORS = [
  "#3B82F6",
  "#EF4444",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
];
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
          colorSpace="hsb"
          className="gap-1 px-1"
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
