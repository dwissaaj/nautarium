"use client";

import { Typography, Button, Slider } from "@heroui/react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  AudioLines,
  LoaderCircle,
  Headset,
  Volume1,
  Volume,
} from "lucide-react";

import AudioTimeline from "./AudioTimeline";
import useAudioPlayback from "@/app/lib/audio/handler/use-playback-handler";

interface AudioFileProps {
  audioId: string | null;
  fileName?: string | null;
}

export default function AudioPlayback({ audioId, fileName }: AudioFileProps) {
  const {
    audioUrl,
    isLoading,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    attachAudioElement,
    handleTimeUpdate,
    handleLoadedMetadata,
    handlePlay,
    handlePause,
    handleEnded,
    togglePlayback,
    handleSeek,
    handleVolumeChange,
    toggleMute,
  } = useAudioPlayback(audioId);

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Typography className="font-bold" type="h2">
          {audioId ? "Audio Playback" : "Load an audio file"}
        </Typography>

        <Typography className="text-sm text-default-500">
          {audioId
            ? "Listen to the original recording and navigate through its audio."
            : "Load an audio file to listen to your recording."}
        </Typography>
      </div>

      <div className="rounded-xl border border-default-300 bg-background p-4 shadow-sm">
        {audioUrl && (
          <audio
            key={audioUrl}
            ref={attachAudioElement}
            src={audioUrl}
            preload="metadata"
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onDurationChange={handleLoadedMetadata}
            onPlay={handlePlay}
            onPause={handlePause}
            onEnded={handleEnded}
          />
        )}

        <div className="flex flex-col gap-5">
          {/* Audio information */}
          <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent/20">
              <Headset className="size-5" />
            </div>

            <div className="min-w-0 flex-1">
              <Typography className="font-bold" type="h3">
                {fileName || "Audio recording"}
              </Typography>

              <Typography className="text-xs text-default-500">
                {isLoading
                  ? "Preparing audio..."
                  : audioUrl
                    ? "Original audio recording"
                    : "No audio recording loaded"}
              </Typography>
            </div>
          </div>

          {/* Loading */}
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-default-500">
              <LoaderCircle className="size-4 animate-spin" />
              Preparing audio playback...
            </div>
          ) : audioUrl ? (
            <>
              {/* Playback controls and timeline */}
              <div className="flex items-center gap-3">
                <Button
                  isIconOnly
                  size="lg"
                  variant="primary"
                  aria-label={isPlaying ? "Pause audio" : "Play audio"}
                  onPress={togglePlayback}
                >
                  {isPlaying ? (
                    <Pause className="size-5" />
                  ) : (
                    <Play className="size-5" />
                  )}
                </Button>

                <AudioTimeline
                  currentTime={currentTime}
                  duration={duration}
                  onSeek={handleSeek}
                />
              </div>

              {/* Volume controls */}

<div className="flex items-center justify-end gap-2 border-t border-default-200 pt-3">
  <Button
    isIconOnly
    size="sm"
    variant="ghost"
    aria-label="Decrease volume"
    onPress={() => handleVolumeChange(Math.max(0, volume - 0.1))}
  >
    <Volume1 className="size-4" />
  </Button>

  <div className="flex w-40 shrink-0 items-center gap-2">
    <Slider
    aria-label="volume slider"
      className="w-full"
      minValue={0}
      maxValue={1}
      step={0.01}
      value={isMuted ? 0 : volume}
      onChange={(value) =>
        handleVolumeChange(Array.isArray(value) ? value[0] : value)
      }
    >
      <Slider.Track className="bg-default-200">
        <Slider.Fill className="bg-nautarium-secondary" />
        <Slider.Thumb className=" border-2 border-background" />
        <Slider.Steps />
      </Slider.Track>
    </Slider>

    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-default-500">
      {Math.round((isMuted ? 0 : volume) * 100)}%
    </span>
  </div>

  <Button
    isIconOnly
    size="sm"
    variant="ghost"
    aria-label="Increase volume"
    onPress={() => handleVolumeChange(Math.min(1, volume + 0.1))}
  >
    <Volume2 className="size-4" />
  </Button>

  <Button
    isIconOnly
    size="sm"
    variant="ghost"
    aria-label={isMuted ? "Unmute audio" : "Mute audio"}
    onPress={toggleMute}
  >
    {isMuted ? (
      <VolumeX className="size-4" />
    ) : (
      <Volume2 className="size-4" />
    )}
  </Button>
</div>
            </>
          ) : (
            <Typography className="text-sm text-default-500">
              No audio recording is currently loaded.
            </Typography>
          )}
        </div>
      </div>
    </div>
  );
}
