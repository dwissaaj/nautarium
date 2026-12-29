
export interface Transcription {
  id: string;
  audioId: string;
  text: string;
  language: string | null;
}

export interface TranscriptResultSegment {
  id: string;
  diarizationSegmentId: string | null;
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

export interface DiarizationSegment {
  start: number;
  end: number;
  speaker: string;
}

export interface DiarizationResultSegment {
  id: string;
  start: number;
  end: number;
  speaker: string;
}

export interface TranscriptionLog {
  audioId: string;
  stage: string;
  message: string;
  progress: number;
  timestamp: string;
}

export interface TranscriptionProgressEvent {
  audioId: string;
  stage: string;
  message: string;
  progress: number;
}

export interface AudioFileMetadata {
  id: string;
  fileName: string;
  fileFormat: string | null;
  fileSize: number;
}

export interface AudioTimelineProps {
  currentTime: number;
  duration: number;
  onSeek: (value: number) => void;
}
