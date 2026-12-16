
import { invoke } from "@tauri-apps/api/core";

export interface Transcription {
  id: string;
  audioId: string;
  text: string;
  language: string | null;
}

export interface TranscriptResultSegment {
  id: string;
  start: number;
  end: number;
  text: string;
  speaker: string | null;
}

export interface TranscriptResultSpeaker {
  id: string;
  label: string;
  name: string;
  color: string;
}

export interface TranscriptResults {
  segments: TranscriptResultSegment[];
  speakers: TranscriptResultSpeaker[];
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

  getTranscriptResults(
    audioId: string,
  ): Promise<TranscriptResults | null> {
    return invoke("get_transcript_results", {
      audioId,
    });
  },
};
