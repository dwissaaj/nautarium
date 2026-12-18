"use client";

import { useState, useEffect } from "react";
import { Button, Card, Typography, Drawer } from "@heroui/react";
import { ChevronLeft, ChevronRight, Check, CloudUpload } from "lucide-react";

import SpeechRecognitionComponent from "../../../../components/(home)/asr/SpeechRecognitionSection";
import DiarizationRecognitionComponent from "../../../../components/(home)/asr/DiarizationRecognitionSection";

import { useAudioFile } from "@/app/lib/audio/handler/use-audio-handler";
import AudioLoadSection from "@/components/(home)/asr/LoadAudioSection";

import { useAudioDrawerStore } from "@/app/lib/audio/audio.state";
import AudioPlayback from "@/components/(home)/asr/AudioPlayback";
const steps = [
  { id: 1, label: "Load Audio" },
  { id: 2, label: "Transcription" },
  { id: 3, label: "Diarization" },
];

interface TranscriptDrawerProps {
  onAudioIdChange: (audioId: string | null) => void;
}
export default function TranscriptDrawer({
  onAudioIdChange,
}: TranscriptDrawerProps) {
  const [activeStep, setActiveStep] = useState(1);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isDiarizing, setIsDiarizing] = useState(false);
  const [hasTranscription, setHasTranscription] = useState(false);
  const isDrawerOpen = useAudioDrawerStore((state) => state.isOpen);
  const setDrawerOpen = useAudioDrawerStore((state) => state.setOpen);
  const {
    audioPath,
    audioId,
    isSelecting,
    isSaving,
    isDeleting,
    handleSelectAudio,
    deleteAudioFile,
  } = useAudioFile();
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => {
    onAudioIdChange(audioId ?? null);
  }, [audioId, onAudioIdChange]);

  function canAccessStep(stepId: number) {
    if (stepId === 1) return true;
    if (stepId === 2) return Boolean(audioId);
    if (stepId === 3) {
      return Boolean(audioId && hasTranscription);
    }

    return false;
  }

  function nextStep() {
    const next = activeStep + 1;

    if (next <= 3 && canAccessStep(next)) {
      setActiveStep(next);
    }
  }

  function previousStep() {
    setActiveStep((current) => Math.max(current - 1, 1));
  }

  return (
    <div>
      <div>
        <AudioPlayback audioId={audioId} fileName={audioPath} />
      </div>
      <section className="font-mono grid gap-4 md:grid-cols-2">
        <Drawer isOpen={isDrawerOpen} onOpenChange={setDrawerOpen}>
          <Drawer.Backdrop variant="blur" isDismissable={false}>
            <Drawer.Content
              placement="right"
              className="w-1/2! max-w-none! ml-auto!"
            >
              <Drawer.Dialog>
                <Drawer.Header>
                  <Drawer.Heading className="text-4xl font-sans">
                    Audio Processing
                  </Drawer.Heading>
                </Drawer.Header>

                <Drawer.Body className="flex flex-col gap-6">
                  {/* Step navigation */}
                  <div className="flex items-center justify-between gap-2">
                    {steps.map((step, index) => {
                      const isActive = activeStep === step.id;
                      const isCompleted = activeStep > step.id;

                      return (
                        <div
                          key={step.id}
                          className="flex flex-1 flex-col items-center gap-2"
                        >
                          <button
                            className={`
                                  flex size-9 items-center justify-center rounded-full border
                                  transition-colors
                                  ${
                                    isActive
                                      ? "border-accent bg-accent text-accent-foreground"
                                      : isCompleted
                                        ? "border-success bg-success text-success-foreground"
                                        : "border-default-300 text-default-500"
                                  }
                                  disabled:cursor-not-allowed disabled:opacity-40
                                `}
                            disabled={!canAccessStep(step.id)}
                            type="button"
                            onClick={() => {
                              if (canAccessStep(step.id)) {
                                setActiveStep(step.id);
                              }
                            }}
                          >
                            {isCompleted ? (
                              <Check className="size-4" />
                            ) : (
                              step.id
                            )}
                          </button>

                          <Typography
                            className={`text-center text-xs ${
                              isActive
                                ? "font-semibold text-foreground"
                                : "text-default-500"
                            }`}
                          >
                            {step.label}
                          </Typography>

                          {index < steps.length - 1 && (
                            <div className="hidden" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Step 1: Load Audio */}
                  {activeStep === 1 && (
                    <AudioLoadSection
                      audioId={audioId ?? null}
                      audioPath={audioPath ?? null}
                      isDeleting={isDeleting}
                      isSaving={isSaving}
                      isSelecting={isSelecting}
                      isTranscribing={isTranscribing}
                      onAudioDeleted={() => {
                        setHasTranscription(false);
                        setActiveStep(1);
                      }}
                      onDeleteAudio={deleteAudioFile}
                      onSelectAudio={handleSelectAudio}
                    />
                  )}

                  {/* Step 2: Speech Recognition */}
                  {activeStep === 2 && (
                    <SpeechRecognitionComponent
                      audioId={audioId}
                      onTranscribingChange={setIsTranscribing}
                      onTranscriptionChange={setHasTranscription}
                    />
                  )}

                  {/* Step 3: Speaker Diarization */}
                  {activeStep === 3 && (
                    <DiarizationRecognitionComponent
                      audioId={audioId}
                      onDiarizingChange={setIsDiarizing}
                    />
                  )}
                </Drawer.Body>

                <Drawer.Footer>
                  <Button slot="close" variant="secondary">
                    Cancel
                  </Button>
                  {activeStep > 1 && (
                    <Button variant="secondary" onPress={previousStep}>
                      <ChevronLeft className="size-4" />
                      Previous
                    </Button>
                  )}

                  {activeStep < 3 && (
                    <Button
                      isDisabled={
                        (activeStep === 1 && !audioId) ||
                        (activeStep === 2 && !hasTranscription) ||
                        isSaving ||
                        isDeleting ||
                        isTranscribing
                      }
                      onPress={nextStep}
                    >
                      Continue
                      <ChevronRight className="size-4" />
                    </Button>
                  )}

                  {activeStep === 3 && (
                    <Button
                      isDisabled={isDiarizing}
                      onPress={() => {
                        // Finish action
                      }}
                    >
                      Finish
                    </Button>
                  )}
                </Drawer.Footer>
              </Drawer.Dialog>
            </Drawer.Content>
          </Drawer.Backdrop>
        </Drawer>
      </section>
    </div>
  );
}
