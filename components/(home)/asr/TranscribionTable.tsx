
"use client";

import { Fragment, useMemo, useState } from "react";

import type {
  TranscriptResultSegment as TranscriptSegment,
  TranscriptResultSpeaker,
} from "@/app/lib/audio/audio.dto";

import {
  Button,
  Table,
  Pagination,
  EmptyState,
  TextArea,
} from "@heroui/react";

import {
  CloudUpload,
  Search,
  Pencil,
  Check,
  X,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

import {
  useAudioDrawerStore,
  useAudioPlaybackStore,
} from "@/app/lib/audio/audio.state";

import { asrApi } from "@/app/lib/audio/api/asr-api";

import TranscriptSearchInput from "./TranscriptSearchInput";
import TranscriptSegmentRow from "./TranscriptSegmentRow";

interface TranscriptResultsProps {
  audioId?: string;
  segments: TranscriptSegment[];
  initialSpeakers?: TranscriptResultSpeaker[];
  isLoading?: boolean;
  onReload?: () => void;
}

interface TranscriptGroup {
  id: string;
  speaker: string | null;
  start: number;
  end: number;
  segments: TranscriptSegment[];
  text: string;
}

type ViewMode = "grouped" | "individual";

const MAX_GROUP_GAP_SECONDS = 1.5;
const ITEMS_PER_PAGE = 20;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return "00:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

function groupTranscriptSegments(
  segments: TranscriptSegment[],
): TranscriptGroup[] {
  const sortedSegments = [...segments].sort(
    (a, b) => a.start - b.start,
  );

  const groups: TranscriptGroup[] = [];

  for (const segment of sortedSegments) {
    const previousGroup = groups[groups.length - 1];

    const canJoin =
      previousGroup !== undefined &&
      previousGroup.speaker === segment.speaker &&
      segment.start - previousGroup.end <=
        MAX_GROUP_GAP_SECONDS;

    if (canJoin) {
      previousGroup.segments.push(segment);

      previousGroup.end = Math.max(
        previousGroup.end,
        segment.end,
      );

      previousGroup.text += ` ${segment.text}`;
    } else {
      groups.push({
        id: segment.id,
        speaker: segment.speaker,
        start: segment.start,
        end: segment.end,
        segments: [segment],
        text: segment.text,
      });
    }
  }

  return groups;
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

  const [viewMode, setViewMode] =
    useState<ViewMode>("grouped");

  const [expandedGroups, setExpandedGroups] = useState<
    Set<string>
  >(new Set());

  const [editingSegmentId, setEditingSegmentId] =
    useState<string | null>(null);

  const [editedText, setEditedText] = useState("");

  const [isSaving, setIsSaving] = useState(false);

  const [editError, setEditError] = useState<string | null>(
    null,
  );

  const [savedTextById, setSavedTextById] = useState<
    Record<string, string>
  >({});

  // Apply locally saved text to the original segments.
  const displayedSegments = useMemo(
    () =>
      segments.map((segment) => ({
        ...segment,
        text: savedTextById[segment.id] ?? segment.text,
      })),
    [segments, savedTextById],
  );

  // Create grouped display data without changing original segments.
  const groupedSegments = useMemo(
    () => groupTranscriptSegments(displayedSegments),
    [displayedSegments],
  );

  // Search and pagination depend on the selected view.
  const filteredGroups = useMemo(
    () =>
      groupedSegments.filter((group) =>
        group.text.toLowerCase().includes(search.toLowerCase()),
      ),
    [groupedSegments, search],
  );

  const filteredIndividualSegments = useMemo(
    () =>
      displayedSegments.filter((segment) =>
        segment.text.toLowerCase().includes(search.toLowerCase()),
      ),
    [displayedSegments, search],
  );

  const totalItems =
    viewMode === "grouped"
      ? filteredGroups.length
      : filteredIndividualSegments.length;

  const totalPages = Math.max(
    1,
    Math.ceil(totalItems / ITEMS_PER_PAGE),
  );

  const paginatedGroups = filteredGroups.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE,
  );

  const paginatedIndividualSegments =
    filteredIndividualSegments.slice(
      (currentPage - 1) * ITEMS_PER_PAGE,
      currentPage * ITEMS_PER_PAGE,
    );

  function handleSearch(value: string) {
    setSearch(value);
    setCurrentPage(1);
  }

  function handleViewModeChange(mode: ViewMode) {
    setViewMode(mode);
    setCurrentPage(1);
    setEditingSegmentId(null);
    setEditedText("");
    setEditError(null);
  }

  function toggleGroup(groupId: string) {
    setExpandedGroups((previous) => {
      const next = new Set(previous);

      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }

      return next;
    });
  }

  function startEditing(segment: TranscriptSegment) {
    setEditingSegmentId(segment.id);
    setEditedText(segment.text);
    setEditError(null);
  }

  function cancelEditing() {
    setEditingSegmentId(null);
    setEditedText("");
    setEditError(null);
  }

  async function saveTranscript(segment: TranscriptSegment) {
    if (!audioId || !editedText.trim() || isSaving) {
      return;
    }

    setIsSaving(true);
    setEditError(null);

    try {
      await asrApi.updateTranscriptSegment(
        audioId,
        segment.id,
        editedText,
      );

      setSavedTextById((previous) => ({
        ...previous,
        [segment.id]: editedText,
      }));

      setEditingSegmentId(null);
      setEditedText("");

      onReload?.();
    } catch {
      setEditError(
        "Unable to save transcript changes. Please try again.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  function getSpeakerName(speakerLabel: string | null) {
    if (!speakerLabel) return "Unassigned";

    const speaker = initialSpeakers.find(
      (item) => item.label === speakerLabel,
    );

    return speaker?.name || speakerLabel;
  }

  // Shared editor for original transcript segments.
  function renderSegmentEditor(segment: TranscriptSegment) {
    const isEditing = editingSegmentId === segment.id;

    if (isEditing) {
      return (
        <div className="flex min-w-64 flex-col gap-2">
          <TextArea
            aria-label="Edit transcript"
            value={editedText}
            onChange={(event) =>
              setEditedText(event.target.value)
            }
            className="min-h-20"
            disabled={isSaving}
          />

          {editError && (
            <p className="text-xs text-danger">
              {editError}
            </p>
          )}

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              isDisabled={isSaving || !editedText.trim()}
              onPress={() => void saveTranscript(segment)}
            >
              <Check className="size-4" />
              {isSaving ? "Saving..." : "Save"}
            </Button>

            <Button
              size="sm"
              variant="tertiary"
              isDisabled={isSaving}
              onPress={cancelEditing}
            >
              <X className="size-4" />
              Cancel
            </Button>
          </div>
        </div>
      );
    }

    return (
      <div className="group flex items-start justify-between gap-3">
        <p className="whitespace-pre-wrap text-sm leading-6">
          {segment.text}
        </p>

        <Button
          isIconOnly
          size="sm"
          variant="ghost"
          aria-label="Edit transcript"
          className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
          onPress={() => startEditing(segment)}
        >
          <Pencil className="size-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* HEADER */}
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

      {/* SEARCH */}
      <TranscriptSearchInput
        value={search}
        onChange={handleSearch}
      />

      {/* VIEW MODE */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">
            Transcript view
          </p>

          <p className="text-xs text-default-500">
            Choose how transcript segments are displayed.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border p-1">
          <Button
            size="sm"
            variant={
              viewMode === "grouped" ? "primary" : "ghost"
            }
            onPress={() => handleViewModeChange("grouped")}
          >
            Grouped
          </Button>

          <Button
            size="sm"
            variant={
              viewMode === "individual" ? "primary" : "ghost"
            }
            onPress={() => handleViewModeChange("individual")}
          >
            Individual
          </Button>
        </div>
      </div>

      {/* TABLE */}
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
                  {/* GROUPED VIEW */}
                  {viewMode === "grouped" &&
                    paginatedGroups.map((group) => {
                      const isExpanded = expandedGroups.has(
                        group.id,
                      );

                      const isActive =
                        currentTime >= group.start &&
                        currentTime < group.end;

                      return (
                        <Fragment key={group.id}>
                          <Table.Row
                            className={
                              isActive ? "bg-default-100" : ""
                            }
                          >
                            <Table.Cell>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-auto min-w-0 px-1 py-1 text-xs tabular-nums text-default-500"
                                onPress={() => seekTo(group.start)}
                              >
                                {formatTime(group.start)} –{" "}
                                {formatTime(group.end)}
                              </Button>
                            </Table.Cell>

                            <Table.Cell>
                              <span className="text-sm font-medium">
                                {getSpeakerName(group.speaker)}
                              </span>
                            </Table.Cell>

                            <Table.Cell>
                              <div className="flex items-start gap-3">
                                <p className="min-w-0 flex-1 whitespace-pre-wrap text-sm leading-6">
                                  {group.text}
                                </p>

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="shrink-0"
                                  onPress={() =>
                                    toggleGroup(group.id)
                                  }
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="size-4" />
                                  ) : (
                                    <ChevronRight className="size-4" />
                                  )}

                                  {isExpanded
                                    ? "Hide segments"
                                    : `${group.segments.length} segments`}
                                </Button>
                              </div>
                            </Table.Cell>
                          </Table.Row>

                          {/* EXPANDED ORIGINAL SEGMENTS */}
                          {isExpanded &&
                            group.segments.map((segment) => {
                              const segmentIsActive =
                                currentTime >= segment.start &&
                                currentTime < segment.end;

                              return (
                                <Table.Row
                                  key={segment.id}
                                  className={
                                    segmentIsActive
                                      ? "bg-default-100"
                                      : "bg-default-50"
                                  }
                                >
                                  <Table.Cell>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-auto min-w-0 px-1 py-1 text-xs tabular-nums text-default-500"
                                      onPress={() =>
                                        seekTo(segment.start)
                                      }
                                    >
                                      {formatTime(segment.start)} –{" "}
                                      {formatTime(segment.end)}
                                    </Button>
                                  </Table.Cell>

                                  <Table.Cell>
                                    <TranscriptSegmentRow
                                      segment={segment}
                                      speakers={initialSpeakers}
                                      audioId={audioId}
                                      onReload={onReload}
                                    />
                                  </Table.Cell>

                                  <Table.Cell>
                                    {renderSegmentEditor(segment)}
                                  </Table.Cell>
                                </Table.Row>
                              );
                            })}
                        </Fragment>
                      );
                    })}

                  {/* INDIVIDUAL VIEW */}
                  {viewMode === "individual" &&
                    paginatedIndividualSegments.map(
                      (segment) => {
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
                            <Table.Cell>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-auto min-w-0 px-1 py-1 text-xs tabular-nums text-default-500"
                                onPress={() => seekTo(segment.start)}
                              >
                                {formatTime(segment.start)} –{" "}
                                {formatTime(segment.end)}
                              </Button>
                            </Table.Cell>

                            <Table.Cell>
                              <TranscriptSegmentRow
                                segment={segment}
                                speakers={initialSpeakers}
                                audioId={audioId}
                                onReload={onReload}
                              />
                            </Table.Cell>

                            <Table.Cell>
                              {renderSegmentEditor(segment)}
                            </Table.Cell>
                          </Table.Row>
                        );
                      },
                    )}
                </Table.Body>
              </Table.Content>
            </Table.ScrollContainer>
          </Table>

          {/* PAGINATION */}
          {totalItems > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-default-500">
                Showing{" "}
                {(currentPage - 1) * ITEMS_PER_PAGE + 1}–
                {Math.min(
                  currentPage * ITEMS_PER_PAGE,
                  totalItems,
                )}{" "}
                of {totalItems}{" "}
                {viewMode === "grouped" ? "groups" : "segments"}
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
