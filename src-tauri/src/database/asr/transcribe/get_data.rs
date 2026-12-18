
use duckdb::params;
use serde::Serialize;
use tauri::State;
use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};

use crate::ProjectState;
use crate::audio::asr::store::audio_error;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptResultSegment {
    pub id: String,
    pub start: f64,
    pub end: f64,
    pub text: String,
    pub speaker: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptResultSpeaker {
    pub id: String,
    pub label: String,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptResults {
    pub segments: Vec<TranscriptResultSegment>,
    pub speakers: Vec<TranscriptResultSpeaker>,
}

#[tauri::command]
pub fn get_transcript_results(
    audio_id: String,
    state: State<'_, ProjectState>,
) -> Result<TranscriptResults, ErrorResponse> {
    // Access the active project.
    let active = state.active.lock().map_err(|error| {
        audio_error(
            3017,
            "Unable to access the active project.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        audio_error(
            3018,
            "No active project is open.",
            "get_transcript_results requires an active project.".to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let connection = &project.connection;

    // Retrieve transcript segments and their assigned speakers.
    let mut segment_statement = connection
        .prepare(
            "
            SELECT
                t.id,
                t.start_time,
                t.end_time,
                t.text,
                s.speaker_label
            FROM transcript_segments t
            LEFT JOIN diarization_segments d
                ON t.diarization_segment_id = d.id
            LEFT JOIN speakers s
                ON d.speaker_id = s.id
            WHERE t.audio_id = ?
            ORDER BY t.start_time ASC
            ",
        )
        .map_err(|error| {
            audio_error(
                3024,
                "Unable to prepare transcript results query.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    let segment_rows = segment_statement
        .query_map(params![audio_id], |row| {
            Ok(TranscriptResultSegment {
                id: row.get(0)?,
                start: row.get(1)?,
                end: row.get(2)?,
                text: row.get(3)?,
                speaker: row.get(4)?,
            })
        })
        .map_err(|error| {
            audio_error(
                3025,
                "Unable to retrieve transcript segments.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    let mut segments = Vec::new();

    for row in segment_rows {
        segments.push(row.map_err(|error| {
            audio_error(
                3025,
                "Unable to read transcript segment.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?);
    }

    // Retrieve all speakers belonging to this audio.
    let mut speaker_statement = connection
        .prepare(
            "
            SELECT
                id,
                speaker_label,
                display_name,
                color
            FROM speakers
            WHERE audio_id = ?
            ORDER BY speaker_label ASC
            ",
        )
        .map_err(|error| {
            audio_error(
                3026,
                "Unable to prepare speakers query.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    let speaker_rows = speaker_statement
        .query_map(params![audio_id], |row| {
            let label: String = row.get(1)?;
            let display_name: Option<String> = row.get(2)?;
            let color: Option<String> = row.get(3)?;

            Ok(TranscriptResultSpeaker {
                id: row.get(0)?,
                label: label.clone(),
                name: display_name.unwrap_or_else(|| label.clone()),
                color: color.unwrap_or_else(|| "#3B82F6".to_string()),
            })
        })
        .map_err(|error| {
            audio_error(
                3027,
                "Unable to retrieve speakers.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    let mut speakers = Vec::new();

    for row in speaker_rows {
        speakers.push(row.map_err(|error| {
            audio_error(
                3027,
                "Unable to read speaker information.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?);
    }

    Ok(TranscriptResults {
        segments,
        speakers,
    })
}
