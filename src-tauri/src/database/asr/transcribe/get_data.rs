
use duckdb::params;
use serde::Serialize;
use tauri::State;

use crate::response::error_code::error_response::{
    ErrorResponse,
    ErrorPriority,
};
use crate::ProjectState;
use crate::audio::asr::store::audio_error;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptResultSegment {
    pub id: String,
    pub diarization_segment_id: Option<String>,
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

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiarizationResultSegment {
    pub id: String,
    pub start: f64,
    pub end: f64,
    pub speaker: String,
}

#[tauri::command]
pub fn get_transcript_results(
    audio_id: String,
    state: State<'_, ProjectState>,
) -> Result<TranscriptResults, ErrorResponse> {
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

    let mut segment_statement = connection
        .prepare(
            "
            SELECT
                t.id,
                t.diarization_segment_id,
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
                diarization_segment_id: row.get(1)?,
                start: row.get(2)?,
                end: row.get(3)?,
                text: row.get(4)?,
                speaker: row.get(5)?,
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

#[tauri::command]
pub fn get_diarization_segments(
    audio_id: String,
    state: State<'_, ProjectState>,
) -> Result<Vec<DiarizationResultSegment>, ErrorResponse> {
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
            "get_diarization_segments requires an active project.".to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let mut statement = project.connection
        .prepare(
            "
            SELECT
                d.id,
                d.start_time,
                d.end_time,
                s.speaker_label
            FROM diarization_segments d
            INNER JOIN speakers s
                ON d.speaker_id = s.id
            WHERE d.audio_id = ?
            ORDER BY d.start_time ASC
            ",
        )
        .map_err(|error| {
            audio_error(
                3028,
                "Unable to prepare diarization segments query.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    let rows = statement
        .query_map(params![audio_id], |row| {
            Ok(DiarizationResultSegment {
                id: row.get(0)?,
                start: row.get(1)?,
                end: row.get(2)?,
                speaker: row.get(3)?,
            })
        })
        .map_err(|error| {
            audio_error(
                3029,
                "Unable to retrieve diarization segments.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    let mut segments = Vec::new();

    for row in rows {
        segments.push(row.map_err(|error| {
            audio_error(
                3029,
                "Unable to read diarization segment.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?);
    }

    Ok(segments)
}

#[tauri::command]
pub fn update_speaker(
    audio_id: String,
    speaker_id: String,
    display_name: String,
    color: String,
    state: State<'_, ProjectState>,
) -> Result<(), ErrorResponse> {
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
            "update_speaker requires an active project.".to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let display_name = display_name.trim();

    if display_name.is_empty() {
        return Err(audio_error(
            3030,
            "Speaker name cannot be empty.",
            "A non-empty display name is required.".to_string(),
            ErrorPriority::Low,
        ));
    }

    let valid_color = color.len() == 7
        && color.starts_with('#')
        && color[1..].chars().all(|character| character.is_ascii_hexdigit());

    if !valid_color {
        return Err(audio_error(
            3031,
            "Invalid speaker color.",
            "Speaker color must be a hexadecimal color such as #3B82F6.".to_string(),
            ErrorPriority::Low,
        ));
    }

    let connection = &project.connection;

    let speaker_exists: i64 = connection
        .query_row(
            "
            SELECT COUNT(*)
            FROM speakers
            WHERE id = ? AND audio_id = ?
            ",
            params![speaker_id, audio_id],
            |row| row.get(0),
        )
        .map_err(|error| {
            audio_error(
                3032,
                "Unable to validate speaker.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    if speaker_exists == 0 {
        return Err(audio_error(
            3033,
            "Speaker not found.",
            "The requested speaker does not belong to this audio file.".to_string(),
            ErrorPriority::Medium,
        ));
    }

    connection
        .execute(
            "
            UPDATE speakers
            SET
                display_name = ?,
                color = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND audio_id = ?
            ",
            params![display_name, color, speaker_id, audio_id],
        )
        .map_err(|error| {
            audio_error(
                3034,
                "Unable to update speaker.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    Ok(())
}

#[tauri::command]
pub fn reassign_diarization_speaker(
    audio_id: String,
    diarization_segment_id: String,
    speaker_id: String,
    state: State<'_, ProjectState>,
) -> Result<(), ErrorResponse> {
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
            "reassign_diarization_speaker requires an active project.".to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let connection = &project.connection;

    let speaker_exists: i64 = connection
        .query_row(
            "
            SELECT COUNT(*)
            FROM speakers
            WHERE id = ? AND audio_id = ?
            ",
            params![speaker_id, audio_id],
            |row| row.get(0),
        )
        .map_err(|error| {
            audio_error(
                3032,
                "Unable to validate speaker.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    if speaker_exists == 0 {
        return Err(audio_error(
            3033,
            "Speaker not found.",
            "The selected speaker does not belong to this audio file.".to_string(),
            ErrorPriority::Medium,
        ));
    }

    let segment_exists: i64 = connection
        .query_row(
            "
            SELECT COUNT(*)
            FROM diarization_segments
            WHERE id = ? AND audio_id = ?
            ",
            params![diarization_segment_id, audio_id],
            |row| row.get(0),
        )
        .map_err(|error| {
            audio_error(
                3035,
                "Unable to validate diarization segment.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    if segment_exists == 0 {
        return Err(audio_error(
            3036,
            "Diarization segment not found.",
            "The requested segment does not belong to this audio file.".to_string(),
            ErrorPriority::Medium,
        ));
    }

    connection
        .execute(
            "
            UPDATE diarization_segments
            SET speaker_id = ?
            WHERE id = ? AND audio_id = ?
            ",
            params![speaker_id, diarization_segment_id, audio_id],
        )
        .map_err(|error| {
            audio_error(
                3037,
                "Unable to reassign speaker.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    Ok(())
}
