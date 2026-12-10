
import { invoke } from "@tauri-apps/api/core";

export interface Transcription {
  id: string;
  audioId: string;
  text: string;
  language: string | null;
}

export const asrApi = {
  loadModel(): Promise<void> {
    return invoke("load_whisper");
  },

  transcribe(
    audioId: string,
    language?: string,
  ): Promise<Transcription> {
    return invoke("transcribe_audio", {
      audioId,
      language,
    });
  },

  getTranscription(
    audioId: string,
  ): Promise<Transcription | null> {
    return invoke("get_transcription", {
      audioId,
    });
  },
};
