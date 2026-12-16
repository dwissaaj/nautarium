"use client";

import { useEffect, useMemo, useState } from "react";

import { Button, Input, Table, Pagination, EmptyState } from "@heroui/react";

import { useTranscribeResultsHandler } from "@/app/lib/audio/use-transcribe-api";

import type {
  TranscriptResultSegment as TranscriptSegment,
  TranscriptResultSpeaker,
} from "@/app/lib/audio/diarization-api";
import { Search } from "lucide-react";
import ColorSpeaker, { DEFAULT_COLORS } from "./SpeakerColor";

export interface TranscriptSpeaker {
  id: string;
  label: string;
  name: string;
  color: string;
}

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

  const [speakers, setSpeakers] =
    useState<TranscriptSpeaker[]>(initialSpeakers);

  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!audioId) return;

    void loadTranscriptResults(audioId);
  }, [audioId]);

  const displayedSegments: TranscriptSegment[] =
    transcriptResults?.segments ?? segments;

  useEffect(() => {
    if (!transcriptResults) return;

    const mappedSpeakers: TranscriptSpeaker[] = transcriptResults.speakers.map(
      (speaker: TranscriptResultSpeaker) => ({
        id: String(speaker.id),
        label: String(speaker.label),
        name: String(speaker.name || speaker.label),
        color: String(speaker.color || "#3B82F6"),
      }),
    );

    setSpeakers(mappedSpeakers);
    onSpeakersChange?.(mappedSpeakers);
  }, [transcriptResults]);

  const speakerMap = useMemo(
    () =>
      new Map<string, TranscriptSpeaker>(
        speakers.map((speaker) => [speaker.label, speaker]),
      ),
    [speakers],
  );

  const filteredSegments = useMemo(
    () =>
      displayedSegments.filter((segment: TranscriptSegment) =>
        segment.text.toLowerCase().includes(search.toLowerCase()),
      ),
    [displayedSegments, search],
  );

  const addMissingSpeakers = () => {
    const labels = [
      ...new Set(
        displayedSegments
          .map((segment) => segment.speaker)
          .filter((label): label is string => Boolean(label)),
      ),
    ];

    const existing = new Set(speakers.map((speaker) => speaker.label));

    const missingSpeakers: TranscriptSpeaker[] = labels
      .filter((label) => !existing.has(label))
      .map((label, index) => ({
        id: label,
        label,
        name: label.replace("SPEAKER_", "Speaker "),
        color:
          DEFAULT_COLORS[(speakers.length + index) % DEFAULT_COLORS.length],
      }));

    const updated = [...speakers, ...missingSpeakers];

    setSpeakers(updated);
    onSpeakersChange?.(updated);
  };
  const updateSpeaker = (
    speakerLabel: string,
    updates: Partial<TranscriptSpeaker>,
  ) => {
    setSpeakers((previousSpeakers) =>
      previousSpeakers.map((speaker) =>
        speaker.label === speakerLabel ? { ...speaker, ...updates } : speaker,
      ),
    );
  };
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const totalPages = Math.max(
    1,
    Math.ceil(filteredSegments.length / itemsPerPage),
  );

  const paginatedSegments = filteredSegments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage,
  );
  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Transcript Results</h2>

          <p className="text-sm text-default-500">
            {displayedSegments.length} transcript segments
          </p>
        </div>

        <div className="flex gap-2">
          {audioId && (
            <Button
              variant="secondary"
              isDisabled={isLoadingTranscriptResults}
              onPress={() => void loadTranscriptResults(audioId)}
            >
              {isLoadingTranscriptResults ? "Loading..." : "Reload Results"}
            </Button>
          )}

          <Button variant="primary" onPress={addMissingSpeakers}>
            Sync Speakers
          </Button>
        </div>
      </div>

      {/* Speakers */}
      {speakers.map((speaker) => (
        <div key={speaker.id}>
          <ColorSpeaker
            speakerLabel={speaker.label}
            color={speaker.color}
            onColorChange={(color) => updateSpeaker(speaker.label, { color })}
          />

          {/* Keep your existing speaker name Input here */}
        </div>
      ))}

      {/* Transcript search */}
      {/* Transcript search and table */}
      <div className="flex flex-col gap-3">
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search transcript..."
          aria-label="Search transcript"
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
                    <Table.Column isRowHeader>TIME</Table.Column>
                    <Table.Column>SPEAKER</Table.Column>
                    <Table.Column>TRANSCRIPT</Table.Column>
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
                    {paginatedSegments.map((segment: TranscriptSegment) => {
                      const speaker = segment.speaker
                        ? speakerMap.get(segment.speaker)
                        : undefined;

                      return (
                        <Table.Row key={segment.id}>
                          <Table.Cell>
                            <span className="whitespace-nowrap text-xs tabular-nums text-default-500">
                              {formatTime(segment.start)} –{" "}
                              {formatTime(segment.end)}
                            </span>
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
                                  style={{ backgroundColor: speaker.color }}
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
                          setCurrentPage((page) => Math.max(1, page - 1))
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
