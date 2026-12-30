
"use client";

import { Input } from "@heroui/react";

interface TranscriptSearchInputProps {
  value: string;
  onChange: (value: string) => void;
}

export default function TranscriptSearchInput({
  value,
  onChange,
}: TranscriptSearchInputProps) {
  return (
    <Input
      aria-label="Search transcript"
      placeholder="Search transcript..."
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
