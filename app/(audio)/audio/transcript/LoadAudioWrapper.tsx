
"use client";

import { useState } from "react";

import { useAudioFile } from "@/app/lib/audio/use-audio-file";

import {
  Button,
  Card,
  Typography,
  Drawer,
  Chip,
} from "@heroui/react";

import {
  AudioLines,
  FolderOpen,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";

import SpeechRecognitionComponent from "./SpeechRecognitionComponent";
import DiarizationRecognitionComponent from "./DiarizationRecognitionComponent copy";

const steps = [
  { id: 1, label: "Load Audio" },
  { id: 2, label: "Transcription" },
  { id: 3, label: "Diarization" },
];

export default function LoadAudioWrapper() {
  const [activeStep, setActiveStep] = useState(1);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [hasTranscription, setHasTranscription] = useState(false);

  const {
    audioPath,
    audioId,
    isSelecting,
    isSaving,
    isDeleting,
    handleSelectAudio,
    deleteAudioFile,
  } = useAudioFile();

  const audioFileName = audioPath
    ? audioPath.split(/[\\/]/).pop()
    : null;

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
      <section className="font-mono grid gap-4 md:grid-cols-2">
        <Card className="border border-default-500 bg-background transition duration-300 hover:bg-accent/20 shadow-sm">
          <Card.Header className="flex flex-row items-center gap-3 px-5 pt-5">
            <div className="flex flex-col gap-1">
              <Typography className="font-semibold" type="h3">
                Load an audio file
              </Typography>

              <Typography className="font-semibold" type="h6">
                Import and process an audio recording.
              </Typography>
            </div>
          </Card.Header>

          <Card.Content className="space-y-4 px-5 py-5 font-sans">
            <Drawer>
              <Button variant="primary">
                Load Data
              </Button>

              <Drawer.Backdrop>
                <Drawer.Content placement="right">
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
                                type="button"
                                onClick={() => {
                                  if (canAccessStep(step.id)) {
                                    setActiveStep(step.id);
                                  }
                                }}
                                disabled={!canAccessStep(step.id)}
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
                        <div className="flex flex-col gap-4">
                          <Typography type="h2">
                            Load Audio
                          </Typography>

                          <Typography className="text-default-500" type="body">
                            Select an audio recording to import into your project.
                          </Typography>

                          <Button
                            className="w-full"
                            onPress={handleSelectAudio}
                            isDisabled={
                              Boolean(audioId) ||
                              isSelecting ||
                              isSaving ||
                              isDeleting
                            }
                          >
                            <FolderOpen className="size-4" />

                            {audioId
                              ? "Audio already loaded"
                              : isSelecting
                                ? "Selecting audio..."
                                : isSaving
                                  ? "Saving to project..."
                                  : "Browse audio files"}
                          </Button>

                          <Typography type="h2">
                            Selected Audio
                          </Typography>

                          {audioPath ? (
                            <div className="flex flex-col gap-3 rounded-lg border border-default-300 p-3">
                              <div className="flex items-center gap-2 min-w-0">
                                <AudioLines className="size-5 shrink-0" />

                                <Typography className="truncate">
                                  {audioFileName}
                                </Typography>
                              </div>

                              {audioId ? (
                                <Chip color="success">
                                  Saved to project
                                </Chip>
                              ) : (
                                <Chip color="warning">
                                  Not saved
                                </Chip>
                              )}

                              <Button
                                className="w-full"
                                variant="danger"
                                onPress={async () => {
                                  await deleteAudioFile();
                                  setHasTranscription(false);
                                  setActiveStep(1);
                                }}
                                isDisabled={
                                  !audioId ||
                                  isDeleting ||
                                  isSaving ||
                                  isTranscribing
                                }
                              >
                                <Trash2 className="size-4" />

                                {isDeleting
                                  ? "Deleting..."
                                  : "Delete from project"}
                              </Button>
                            </div>
                          ) : (
                            <Typography className="text-default-500">
                              No audio selected.
                            </Typography>
                          )}
                        </div>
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
                        />
                      )}
                    </Drawer.Body>

                    <Drawer.Footer>
                      {activeStep > 1 && (
                        <Button
                          variant="secondary"
                          onPress={previousStep}
                        >
                          <ChevronLeft className="size-4" />
                          Previous
                        </Button>
                      )}

                      {activeStep < 3 && (
                        <Button
                          onPress={nextStep}
                          isDisabled={
                            (activeStep === 1 && !audioId) ||
                            (activeStep === 2 && !hasTranscription) ||
                            isSaving ||
                            isDeleting ||
                            isTranscribing
                          }
                        >
                          Continue
                          <ChevronRight className="size-4" />
                        </Button>
                      )}

                      {activeStep === 3 && (
                        <Button slot="close" variant="secondary">
                          Finish
                        </Button>
                      )}
                    </Drawer.Footer>
                  </Drawer.Dialog>
                </Drawer.Content>
              </Drawer.Backdrop>
            </Drawer>
          </Card.Content>
        </Card>
      </section>
    </div>
  );
}
