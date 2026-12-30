import { invoke } from "@tauri-apps/api/core";

import { Transcription, TranscriptResults } from "../audio.dto";

export const asrApi = {
  loadModel(): Promise<void> {
    return invoke("load_whisper");
  },

  transcribe(audioId: string, language?: string): Promise<Transcription> {
    return invoke("transcribe_audio", {
      audioId,
      language,
    });
  },

  getTranscription(audioId: string): Promise<Transcription | null> {
    return invoke("get_transcription", {
      audioId,
    });
  },

  getTranscriptResults(audioId: string): Promise<TranscriptResults | null> {
    return invoke("get_transcript_results", {
      audioId,
    });
  },

  updateTranscriptSegment(
    audioId: string,
    segmentId: string,
    text: string,
  ): Promise<void> {
    return invoke("update_transcript_segment", {
      audioId,
      segmentId,
      text,
    });
  },
};