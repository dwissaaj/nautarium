
"use client";

import { AudioTimelineProps } from "@/app/lib/audio/audio.dto";
import { formatTime } from "@/app/lib/audio/handler/use-playback-handler";



export default function AudioTimeline({
  currentTime,
  duration,
  onSeek,
}: AudioTimelineProps) {
  const progress =
    duration > 0
      ? Math.min((currentTime / duration) * 100, 100)
      : 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold tabular-nums">
          {formatTime(currentTime)}
        </span>

        <span className="text-xs text-default-500 tabular-nums">
          {formatTime(duration)}
        </span>
      </div>

      <div
        className="relative flex h-6 w-full items-center"
        role="group"
        aria-label="Audio timeline"
      >
        {/* Background track */}
        <div className="absolute h-2 w-full overflow-hidden rounded-full bg-default-200">
          {/* Played portion */}
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Position indicator */}
        <div
          className="pointer-events-none absolute size-3.5 rounded-full border-2 border-background bg-accent shadow-md"
          style={{
            left: `${progress}%`,
            transform: "translateX(-50%)",
          }}
        />

        {/* Interactive range */}
        <input
          type="range"
          aria-label="Audio playback position"
          min={0}
          max={Math.max(duration, 1)}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          disabled={!duration}
          onChange={(event) => onSeek(Number(event.target.value))}
          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </div>

      <div className="flex justify-between text-[10px] text-default-400">
        <span>Start</span>
        <span>End</span>
      </div>
    </div>
  );
}
