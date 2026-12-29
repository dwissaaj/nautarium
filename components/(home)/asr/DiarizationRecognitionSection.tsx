
"use client";

import {
  Button,
  Typography,
  Chip,
  Label,
  ProgressBar,
  toast,
} from "@heroui/react";
import { Users, CheckCircle2, AlertCircle } from "lucide-react";
import { createElement, useCallback, useEffect, useState } from "react";

import DiarizationModelSection from "./DiarizationSection";
import SpeakerSettingsSection from "./SpeakerSection";
import SpeakerManagementSection from "./SpeakerManagementSection";

import { useModel } from "@/app/lib/audio/handler/use-model-handler";
import { diarizationApi } from "@/app/lib/audio/api/diarization-api";
import { asrApi } from "@/app/lib/audio/api/asr-api";

import type {
  DiarizationResultSegment,
  TranscriptResultSpeaker,
} from "@/app/lib/audio/audio.dto";

import { normalizeError } from "@/app/lib/response/error";

interface DiarizationRecognitionComponentProps {
  audioId: string | null;
  onDiarizingChange: (isDiarizing: boolean) => void;
  onTranscriptRefresh: () => void;
}

export default function DiarizationRecognitionComponent({
  audioId,
  onDiarizingChange,
  onTranscriptRefresh,
}: DiarizationRecognitionComponentProps) {
  const {
    isLoadingModel,
    isModelLoaded,
    isDiarizing,
    isManualCount,
    setIsManualCount,
    speakerCount,
    setSpeakerCount,
    segments,
    diarizeAudio,
    loadModel,
  } = useModel(audioId);

  const [speakers, setSpeakers] = useState<TranscriptResultSpeaker[]>([]);
  const [diarizationSegments, setDiarizationSegments] = useState<
    DiarizationResultSegment[]
  >([]);
  const [isLoadingManagement, setIsLoadingManagement] = useState(false);

  useEffect(() => {
    onDiarizingChange(isDiarizing);
  }, [isDiarizing, onDiarizingChange]);

  const loadManagementData = useCallback(async () => {
    if (!audioId) {
      setSpeakers([]);
      setDiarizationSegments([]);
      return;
    }

    setIsLoadingManagement(true);

    try {
      const [transcript, diarization] = await Promise.all([
        asrApi.getTranscriptResults(audioId),
        diarizationApi.getDiarizationSegments(audioId),
      ]);

      setSpeakers(transcript?.speakers ?? []);
      setDiarizationSegments(diarization ?? []);
    } catch (error) {
      const normalizedError = normalizeError(error);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });
    } finally {
      setIsLoadingManagement(false);
    }
  }, [audioId]);

  useEffect(() => {
    void loadManagementData();
  }, [loadManagementData]);

  async function handleUpdateSpeaker(
    speakerId: string,
    displayName: string,
    color: string,
  ) {
    if (!audioId) return;

    try {
      await diarizationApi.updateSpeaker(
        audioId,
        speakerId,
        displayName,
        color,
      );

      await loadManagementData();
      onTranscriptRefresh();

      toast("Speaker updated successfully.", {
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (error) {
      const normalizedError = normalizeError(error);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      throw error;
    }
  }

  async function handleReassignSpeaker(
    segmentId: string,
    speakerId: string,
  ) {
    if (!audioId) return;

    try {
      await diarizationApi.reassignSpeaker(
        audioId,
        segmentId,
        speakerId,
      );

      await loadManagementData();
      onTranscriptRefresh();

      toast("Speaker assignment updated.", {
        indicator: createElement(CheckCircle2),
        variant: "success",
      });
    } catch (error) {
      const normalizedError = normalizeError(error);

      toast(normalizedError.describe, {
        description: `Error code: ${normalizedError.code}`,
        indicator: createElement(AlertCircle),
        variant: "danger",
      });

      throw error;
    }
  }

  async function handleDiarize() {
    const result = await diarizeAudio();

    if (result) {
      await loadManagementData();
      onTranscriptRefresh();
    }
  }

  return (
    <div className="flex flex-col gap-5 border-t border-default-300 pt-4">
      <div className="flex items-center justify-between">
        <Typography className="font-sans" type="h2">
          Speaker Diarization
        </Typography>

        <Chip color={isModelLoaded ? "success" : "default"}>
          {isModelLoaded ? "Model ready" : "Not loaded"}
        </Chip>
      </div>

      <Typography className="font-sans text-default-500" type="body">
        Identify different speakers and determine when each speaker is talking.
      </Typography>

      <DiarizationModelSection
        isLoaded={isModelLoaded}
        isLoading={isLoadingModel}
        onLoad={loadModel}
      />

      <SpeakerSettingsSection
        isEnabled={isModelLoaded}
        isManualCount={isManualCount}
        speakerCount={speakerCount}
        onManualCountChange={setIsManualCount}
        onSpeakerCountChange={setSpeakerCount}
      />

      <div className="flex flex-col gap-3 border-t border-default-300 pt-4">
        <Button
          className="w-full"
          isDisabled={!isModelLoaded || !audioId || isDiarizing}
          onPress={() => void handleDiarize()}
        >
          <Users className="size-4" />
          {isDiarizing ? "Process Begin Please Wait" : "Begin Process"}
        </Button>

        {isDiarizing && (
          <div className="flex flex-col gap-2">
            <Typography className="text-default-500" type="body">
              Identify speakers. Longer tracks require more processing time.
            </Typography>

            <ProgressBar
              isIndeterminate
              aria-label="Loading"
              className="w-full"
            >
              <Label>Processing Track</Label>
              <ProgressBar.Track>
                <ProgressBar.Fill />
              </ProgressBar.Track>
            </ProgressBar>
          </div>
        )}

        {!isDiarizing && segments.length > 0 && (
          <Typography className="text-default-500" type="body">
            {segments.length} diarization segments identified.
          </Typography>
        )}
      </div>

      {audioId && (
        <div className="flex flex-col gap-3 border-t border-default-300 pt-4">
          {isLoadingManagement ? (
            <Typography className="text-sm text-default-500" type="body">
              Loading speaker information...
            </Typography>
          ) : (
            <SpeakerManagementSection
              speakers={speakers}
              onUpdateSpeaker={handleUpdateSpeaker}
            />
          )}
        </div>
      )}
    </div>
  );
}
