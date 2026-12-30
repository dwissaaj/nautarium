use duckdb::params;
use crate::ProjectState;
use tauri::State;
use crate::response::error_code::error_response::{
    ErrorResponse,
    ErrorPriority,
};
use crate::audio::asr::store::audio_error;

#[tauri::command]
pub fn update_transcript_segment(
    audio_id: String,
    segment_id: String,
    text: String,
    state: State<'_, ProjectState>,
) -> Result<(), ErrorResponse> {
    if text.trim().is_empty() {
        return Err(audio_error(
            3030,
            "Transcript text cannot be empty.",
            "update_transcript_segment received empty text.".to_string(),
            ErrorPriority::Medium,
        ));
    }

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
            "update_transcript_segment requires an active project.".to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let updated = project.connection
        .execute(
            "
            UPDATE transcript_segments
            SET text = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND audio_id = ?
            ",
            params![text, segment_id, audio_id],
        )
        .map_err(|error| {
            audio_error(
                3031,
                "Unable to update transcript text.",
                error.to_string(),
                ErrorPriority::Medium,
            )
        })?;

    if updated == 0 {
        return Err(audio_error(
            3032,
            "Transcript segment was not found.",
            format!(
                "No transcript segment found with id {segment_id} for audio {audio_id}."
            ),
            ErrorPriority::Medium,
        ));
    }

    Ok(())
}