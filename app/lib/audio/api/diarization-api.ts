import { invoke } from "@tauri-apps/api/core";

import { DiarizationSegment } from "../audio.dto";

export const diarizationApi = {
  loadModel(): Promise<string> {
    return invoke("load_diarization_model");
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
