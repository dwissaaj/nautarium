"use client";

import { useState } from "react";

import TranscriptResults from "../../../../components/(home)/asr/TranscribionTable";

import TranscriptDrawer from "./TranscriptDrawer";

export default function Page() {
  const [audioId, setAudioId] = useState<string | null>(null);
1
  return (
    <div className="flex flex-col gap-6">
      <TranscriptDrawer onAudioIdChange={setAudioId} />

      <div className="mt-8 flex w-full">
        <TranscriptResults audioId={audioId ?? undefined} segments={[]} />
      </div>
    </div>
  );
}
