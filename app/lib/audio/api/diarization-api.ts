
import { invoke } from "@tauri-apps/api/core";

import type {
  DiarizationSegment,
  DiarizationResultSegment,
} from "../audio.dto";

import { SuccessResponse } from "../../response/success";

export const diarizationApi = {
  loadModel(): Promise<SuccessResponse> {
    return invoke<SuccessResponse>("load_diarization_model");
  },

  diarize(
    audioId: string,
    numSpeakers?: number,
  ): Promise<DiarizationSegment[]> {
    return invoke("diarize_audio", {
      audioId,
      numSpeakers: numSpeakers ?? null,
    });
  },

  getDiarizationSegments(
    audioId: string,
  ): Promise<DiarizationResultSegment[]> {
    return invoke("get_diarization_segments", {
      audioId,
    });
  },

  updateSpeaker(
    audioId: string,
    speakerId: string,
    displayName: string,
    color: string,
  ): Promise<void> {
    return invoke("update_speaker", {
      audioId,
      speakerId,
      displayName,
      color,
    });
  },

  reassignSpeaker(
    audioId: string,
    diarizationSegmentId: string,
    speakerId: string,
  ): Promise<void> {
    return invoke("reassign_diarization_speaker", {
      audioId,
      diarizationSegmentId,
      speakerId,
    });
  },
};
