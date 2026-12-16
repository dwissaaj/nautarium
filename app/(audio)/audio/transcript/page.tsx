"use client";

import { useState } from "react";
import LoadAudioWrapper from "./TranscripDrawer";
import TranscriptResults from "../../../../components/(home)/asr/TranscribionTable";

export default function Page() {
  const [audioId, setAudioId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-6">
      <LoadAudioWrapper onAudioIdChange={setAudioId} />

      <div className="mt-8 flex w-full">
        <TranscriptResults
          audioId={audioId ?? undefined}
          segments={[]}
        />
      </div>
    </div>
  );
}