
"use client";

import { useCallback, useEffect, useState } from "react";


import TranscriptDrawer from "./TranscriptDrawer";

import { useTranscribeResultsHandler } from "@/app/lib/audio/handler/use-transcribe-handler";
import TranscriptResults from "@/components/(home)/asr/TranscribionTable";

export default function TranscriptPage() {
  const [audioId, setAudioId] = useState<string | null>(null);

  const {
    transcriptResults,
    isLoadingTranscriptResults,
    loadTranscriptResults,
  } = useTranscribeResultsHandler();

  const refreshTranscript = useCallback(() => {
    if (audioId) {
      void loadTranscriptResults(audioId);
    }
  }, [audioId, loadTranscriptResults]);

  useEffect(() => {
    if (audioId) {
      void loadTranscriptResults(audioId);
    }
  }, [audioId, loadTranscriptResults]);

  return (
    <div className="flex w-full flex-col gap-6">
      <TranscriptDrawer
        onAudioIdChange={setAudioId}
        onTranscriptRefresh={refreshTranscript}
      />

      <TranscriptResults
        audioId={audioId ?? undefined}
        segments={transcriptResults?.segments ?? []}
        initialSpeakers={transcriptResults?.speakers ?? []}
        isLoading={isLoadingTranscriptResults}
        onReload={refreshTranscript}
      />
    </div>
  );
}
