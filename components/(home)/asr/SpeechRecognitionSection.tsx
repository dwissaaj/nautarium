"use client";

import { useEffect, useRef } from "react";
import { Button, Typography, ProgressBar, Label } from "@heroui/react";
import { BrainCircuit, FileText, Terminal } from "lucide-react";

import { useTranscriptHandler } from "@/app/lib/audio/handler/use-transcript-handler";

interface SpeechRecognitionComponentProps {
  audioId: string | null;
  onTranscribingChange: (isTranscribing: boolean) => void;
  onTranscriptionChange: (hasTranscription: boolean) => void;
}

export default function SpeechRecognitionComponent({
  audioId,
  onTranscribingChange,
  onTranscriptionChange,
}: SpeechRecognitionComponentProps) {
  const {
    isLoadingModel,
    isTranscribing,
    isLoadingTranscription,
    isModelLoaded,
    transcription,
    progressLogs,
    loadModel,
    loadTranscription,
    transcribe,
  } = useTranscriptHandler();

  const logContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onTranscribingChange(isTranscribing);
  }, [isTranscribing, onTranscribingChange]);

  useEffect(() => {
    if (!audioId) {
      onTranscriptionChange(false);

      return;
    }

    let cancelled = false;

    async function restoreTranscription() {
      const result = await loadTranscription(audioId!);

      if (!cancelled) {
        onTranscriptionChange(Boolean(result?.text?.trim()));
      }
    }

    void restoreTranscription();

    return () => {
      cancelled = true;
    };
  }, [audioId]);

  useEffect(() => {
    const container = logContainerRef.current;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [progressLogs]);

  async function handleTranscribe() {
    if (!audioId) return;

    const result = await transcribe(audioId);

    onTranscriptionChange(Boolean(result?.text?.trim()));
  }

  const transcriptText = transcription?.text?.trim() ?? "";
  const preview = transcriptText.slice(0, 500);

  return (
    <div className="flex flex-col gap-4 border-t border-default-300 pt-4">
      <Typography className="font-sans" type="h2">
        Speech Recognition
      </Typography>

      <Button
        className="w-full"
        isDisabled={isLoadingModel || isModelLoaded}
        variant="secondary"
        onPress={loadModel}
      >
        <BrainCircuit className="size-4" />

        {isLoadingModel
          ? "Loading Diarization..."
          : isModelLoaded
            ? "Diarization ready"
            : "Load Diarization model"}
      </Button>

      {isLoadingModel && (
        <ProgressBar
          aria-label="Loading diarization model"
          isIndeterminate
          size="sm"
        />
      )}

      <Button
        className="w-full"
        isDisabled={
          !audioId || !isModelLoaded || isTranscribing || isLoadingTranscription
        }
        onPress={handleTranscribe}
      >
        {isTranscribing
          ? "Transcribing..."
          : transcriptText
            ? "Re-transcribe audio"
            : "Transcribe audio"}
      </Button>

      <div className="flex flex-col gap-3 rounded-lg border border-default-300 p-4">
        <div className="flex items-center gap-2">
          <FileText className="size-4" />

          <Typography type="h3">Transcript Preview</Typography>
        </div>

        {(isTranscribing || isLoadingTranscription) && (
          <ProgressBar
            isIndeterminate
            aria-label={
              isTranscribing ? "Transcribing audio" : "Loading transcript"
            }
            className="w-full"
            color="accent"
            size="lg"
          >
            <Label>
              {isTranscribing
                ? "Whisper is transcribing your audio..."
                : "Loading saved transcript..."}
            </Label>

            <ProgressBar.Track>
              <ProgressBar.Fill />
            </ProgressBar.Track>
          </ProgressBar>
        )}

        {isTranscribing && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="size-4 text-default-500" />

              <Typography type="h3">Transcription Logs</Typography>

              <Typography className="ml-auto text-xs text-default-500">
                {progressLogs.length} events
              </Typography>
            </div>

            <div
              ref={logContainerRef}
              aria-live="polite"
              className="max-h-56 min-h-16 overflow-y-auto rounded-md border border-default-300 bg-default-50 p-3 font-mono"
            >
              {progressLogs.length === 0 ? (
                <Typography className="text-xs text-default-500">
                  Waiting for Whisper progress events...
                </Typography>
              ) : (
                <div className="flex flex-col gap-2">
                  {progressLogs.map((log, index) => (
                    <div
                      key={`${log.stage}-${index}`}
                      className="flex flex-col gap-0.5"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Typography className="text-[10px] text-default-400">
                          {log.timestamp}
                        </Typography>

                        <Typography className="text-[10px] font-semibold uppercase text-default-500">
                          {log.stage}
                        </Typography>

                        {typeof log.progress === "number" && (
                          <Typography className="text-[10px] text-default-400">
                            {log.progress}%
                          </Typography>
                        )}
                      </div>

                      <Typography className="wrap-break-word text-xs text-default-700">
                        {log.message}
                      </Typography>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {!isTranscribing &&
          !isLoadingTranscription &&
          (transcriptText ? (
            <>
              <div className="max-h-48 overflow-y-auto">
                <Typography className="whitespace-pre-wrap text-default-600">
                  {preview}
                  {transcriptText.length > 500 ? "..." : ""}
                </Typography>
              </div>

              <Typography className="text-xs text-success">
                Transcript saved to project
              </Typography>
            </>
          ) : (
            <Typography className="text-default-500">
              No transcript available. Load Whisper and transcribe your audio.
            </Typography>
          ))}
      </div>
    </div>
  );
}
