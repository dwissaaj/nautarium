
"use client";

import type { TranscriptResultSegment as TranscriptSegment } from "@/app/lib/audio/audio.dto";

import { useMemo, useState } from "react";
import {
  Button,
  Input,
  Table,
  Pagination,
  EmptyState,
} from "@heroui/react";

import { CloudUpload, Search } from "lucide-react";

import ColorSpeaker from "./SpeakerColor";

import { useTranscribeResultsHandler } from "@/app/lib/audio/handler/use-transcribe-handler";

import {
  useSpeakers,
  type TranscriptSpeaker,
} from "@/app/lib/audio/handler/use-speaker-handler";

import {
  useAudioDrawerStore,
  useAudioPlaybackStore,
} from "@/app/lib/audio/audio.state";

interface TranscriptResultsProps {
  audioId?: string;
  segments: TranscriptSegment[];
  initialSpeakers?: TranscriptSpeaker[];
  onSpeakersChange?: (speakers: TranscriptSpeaker[]) => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "00:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

export default function TranscriptResults({
  audioId,
  segments,
  initialSpeakers = [],
  onSpeakersChange,
}: TranscriptResultsProps) {
  const {
    transcriptResults,
    isLoadingTranscriptResults,
    loadTranscriptResults,
  } = useTranscribeResultsHandler();

  const openDrawer = useAudioDrawerStore(
    (state) => state.openDrawer,
  );

  const seekTo = useAudioPlaybackStore(
    (state) => state.seekTo,
  );

  const currentTime = useAudioPlaybackStore(
    (state) => state.currentTime,
  );

  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(
    null,
  );

  const displayedSegments: TranscriptSegment[] =
    transcriptResults?.segments ?? segments;

  const { speakers, speakerMap, updateSpeaker } = useSpeakers({
    initialSpeakers,
    transcriptResults,
    displayedSegments,
    onSpeakersChange,
  });

  const filteredSegments = useMemo(
    () =>
      displayedSegments.filter((segment) =>
        segment.text.toLowerCase().includes(search.toLowerCase()),
      ),
    [displayedSegments, search],
  );

  const itemsPerPage = 20;

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSegments.length / itemsPerPage),
  );

  const paginatedSegments = filteredSegments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );

  function handleSegmentClick(segment: TranscriptSegment) {
    const startTime = Number(segment.start);

    if (!Number.isFinite(startTime)) return;

    setSelectedSegmentId(segment.id);
    seekTo(Math.max(0, startTime));
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">
            Transcript Results
          </h2>

          <p className="text-sm text-default-500">
            {displayedSegments.length} transcript segments
          </p>
        </div>

        <div className="flex gap-2">
          {audioId && (
            <Button
              isDisabled={isLoadingTranscriptResults}
              variant="secondary"
              onPress={() => void loadTranscriptResults(audioId)}
            >
              {isLoadingTranscriptResults
                ? "Loading..."
                : "Reload Results"}
            </Button>
          )}

          <Button
            aria-label="Load Audio"
            size="sm"
            variant="primary"
            onPress={openDrawer}
          >
            Load Audio
            <CloudUpload className="size-4" />
          </Button>
        </div>
      </div>

      {/* Speakers */}
      <div className="flex flex-col gap-3">
        {speakers.map((speaker) => (
          <div
            key={speaker.id}
            className="flex flex-wrap items-center gap-3"
          >
            <span className="min-w-24 font-medium">
              {speaker.label}
            </span>

            <Input
              aria-label={`${speaker.label} name`}
              placeholder="Speaker name"
              value={speaker.name}
              onChange={(event) =>
                updateSpeaker(speaker.label, {
                  name: event.target.value,
                })
              }
            />

            <ColorSpeaker
              color={speaker.color}
              speakerLabel={speaker.label}
              onColorChange={(color) =>
                updateSpeaker(speaker.label, { color })
              }
            />
          </div>
        ))}
      </div>

      {/* Transcript search */}
      <div className="flex flex-col gap-3">
        <Input
          aria-label="Search transcript"
          placeholder="Search transcript..."
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setCurrentPage(1);
          }}
        />

        {isLoadingTranscriptResults ? (
          <p className="py-4 text-center text-sm text-default-500">
            Loading transcript results...
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <Table className="min-h-50">
              <Table.ScrollContainer>
                <Table.Content
                  aria-label="Transcript segments"
                  className="h-full min-w-150"
                >
                  <Table.Header>
                    <Table.Column isRowHeader>
                      TIME
                    </Table.Column>
                    <Table.Column>
                      SPEAKER
                    </Table.Column>
                    <Table.Column>
                      TRANSCRIPT
                    </Table.Column>
                  </Table.Header>

                  <Table.Body
                    renderEmptyState={() => (
                      <EmptyState className="flex h-full w-full flex-col items-center justify-center gap-4 text-center">
                        <Search className="size-6 text-muted" />

                        <span className="text-sm text-muted">
                          No transcript segments found
                        </span>
                      </EmptyState>
                    )}
                  >
                    {paginatedSegments.map((segment) => {
                      const speaker = segment.speaker
                        ? speakerMap.get(segment.speaker)
                        : undefined;

                      const isActive =
                        selectedSegmentId === segment.id ||
                        (currentTime >= segment.start &&
                          currentTime < segment.end);

                      return (
                        <Table.Row
                          key={segment.id}
                          className={`cursor-pointer transition-colors ${
                            isActive
                              ? "bg-accent/20"
                              : "hover:bg-accent/10"
                          }`}
                          onAction={() => handleSegmentClick(segment)}
                        >
                          <Table.Cell>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-auto min-w-0 px-1 py-1 text-xs tabular-nums text-default-500"
                              aria-label={`Play audio from ${formatTime(segment.start)}`}
                              onPress={() => handleSegmentClick(segment)}
                            >
                              {formatTime(segment.start)} –{" "}
                              {formatTime(segment.end)}
                            </Button>
                          </Table.Cell>

                          <Table.Cell>
                            {speaker ? (
                              <span
                                className="inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium"
                                style={{
                                  backgroundColor: `${speaker.color}20`,
                                  color: speaker.color,
                                }}
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{
                                    backgroundColor: speaker.color,
                                  }}
                                />

                                {speaker.name}
                              </span>
                            ) : (
                              <span className="text-xs text-default-400">
                                Unassigned
                              </span>
                            )}
                          </Table.Cell>

                          <Table.Cell>
                            <p className="whitespace-pre-wrap text-sm leading-6">
                              {segment.text}
                            </p>
                          </Table.Cell>
                        </Table.Row>
                      );
                    })}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>

            {/* Pagination */}
            {filteredSegments.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-default-500">
                  Showing {(currentPage - 1) * itemsPerPage + 1}–
                  {Math.min(
                    currentPage * itemsPerPage,
                    filteredSegments.length,
                  )}{" "}
                  of {filteredSegments.length} segments
                </span>

                <Pagination>
                  <Pagination.Content>
                    <Pagination.Item>
                      <Pagination.Previous
                        isDisabled={currentPage === 1}
                        onPress={() =>
                          setCurrentPage((page) =>
                            Math.max(1, page - 1),
                          )
                        }
                      >
                        <Pagination.PreviousIcon />
                        Previous
                      </Pagination.Previous>
                    </Pagination.Item>

                    {Array.from(
                      { length: totalPages },
                      (_, index) => index + 1,
                    ).map((page) => (
                      <Pagination.Item key={page}>
                        <Pagination.Link
                          isActive={currentPage === page}
                          onPress={() => setCurrentPage(page)}
                        >
                          {page}
                        </Pagination.Link>
                      </Pagination.Item>
                    ))}

                    <Pagination.Item>
                      <Pagination.Next
                        isDisabled={currentPage === totalPages}
                        onPress={() =>
                          setCurrentPage((page) =>
                            Math.min(totalPages, page + 1),
                          )
                        }
                      >
                        Next
                        <Pagination.NextIcon />
                      </Pagination.Next>
                    </Pagination.Item>
                  </Pagination.Content>
                </Pagination>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
