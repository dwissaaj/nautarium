"use client";

import type {
  TranscriptResultSegment as TranscriptSegment,
  TranscriptResultSpeaker,
} from "@/app/lib/audio/audio.dto";

import { useMemo, useState } from "react";

import {
  Button,
  Table,
  Pagination,
  EmptyState,
} from "@heroui/react";

import { CloudUpload, Search } from "lucide-react";

import {
  useAudioDrawerStore,
  useAudioPlaybackStore,
} from "@/app/lib/audio/audio.state";

import TranscriptSearchInput from "./TranscriptSearchInput";
import TranscriptSegmentRow from "./TranscriptSegmentRow";

interface TranscriptResultsProps {
  audioId?: string;
  segments: TranscriptSegment[];
  initialSpeakers?: TranscriptResultSpeaker[];
  isLoading?: boolean;
  onReload?: () => void;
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
  isLoading = false,
  onReload,
}: TranscriptResultsProps) {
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

  const filteredSegments = useMemo(
    () =>
      segments.filter((segment) =>
        segment.text.toLowerCase().includes(search.toLowerCase()),
      ),
    [segments, search],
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

  return (
    <div className="flex w-full flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">
            Transcript Results
          </h2>

          <p className="text-sm text-default-500">
            {segments.length} transcript segments
          </p>
        </div>

        <div className="flex gap-2">
          {audioId && onReload && (
            <Button
              isDisabled={isLoading}
              variant="secondary"
              onPress={onReload}
            >
              {isLoading ? "Loading..." : "Reload Results"}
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

      <TranscriptSearchInput
        value={search}
        onChange={(value) => {
          setSearch(value);
          setCurrentPage(1);
        }}
      />

      {isLoading ? (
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
                    const isActive =
                      currentTime >= segment.start &&
                      currentTime < segment.end;

                    return (
                      <Table.Row
                        key={segment.id}
                        className={
                          isActive ? "bg-default-100" : ""
                        }
                      >
                        {/* TIME */}
                        <Table.Cell>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-auto min-w-0 px-1 py-1 text-xs tabular-nums text-default-500"
                            aria-label={`Play audio from ${formatTime(segment.start)}`}
                            onPress={() => seekTo(segment.start)}
                          >
                            {formatTime(segment.start)} –{" "}
                            {formatTime(segment.end)}
                          </Button>
                        </Table.Cell>

                        {/* SPEAKER */}
                        <Table.Cell>
                          <TranscriptSegmentRow
                            segment={segment}
                            speakers={initialSpeakers}
                            audioId={audioId}
                            onReload={onReload}
                          />
                        </Table.Cell>

                        {/* TRANSCRIPT */}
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
  );
}