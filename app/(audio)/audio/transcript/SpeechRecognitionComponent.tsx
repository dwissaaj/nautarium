import { useAudioFile } from "@/app/lib/audio/use-audio-file";
import { useTranscriptHandler } from "@/app/lib/audio/use-transcript-handler";

import { Button, Typography, } from "@heroui/react";

import {  BrainCircuit } from "lucide-react";

export default function SpeechRecognitionComponent() {
  const {
    audioPath,
    audioId,
    isSelecting,
    isSaving,
    isDeleting,
    handleSelectAudio,
    deleteAudioFile,
  } = useAudioFile();
  const {
    isLoadingModel,
    isTranscribing,
    isModelLoaded,
    loadModel,
    transcribe,
  } = useTranscriptHandler();
  return (
    <div className="flex flex-col gap-3 border-t border-default-300 pt-4">
      <Typography className="font-sans" type="h2">
        Speech Recognition
      </Typography>

      <Button
        className="w-full"
        variant="secondary"
        onPress={loadModel}
        isDisabled={isLoadingModel || isModelLoaded}
      >
        <BrainCircuit className="size-4" />
        {isLoadingModel
          ? "Loading Whisper..."
          : isModelLoaded
            ? "Whisper ready"
            : "Load Whisper model"}
      </Button>

      <Button
        className="w-full"
        onPress={() => audioId && transcribe(audioId)}
        isDisabled={
          !audioId || !isModelLoaded || isTranscribing || isSaving || isDeleting
        }
      >
        {isTranscribing ? "Transcribing..." : "Transcribe audio"}
      </Button>
    </div>
  );
}
