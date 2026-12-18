
import { invoke } from "@tauri-apps/api/core";

import type { DiarizationSegment } from "../audio.dto";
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
};
