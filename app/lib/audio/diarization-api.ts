
import { invoke } from "@tauri-apps/api/core";

export interface DiarizationSegment {
  start: number;
  end: number;
  speaker: string;
}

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
