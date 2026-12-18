use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};
use tauri::State;
use crate::ProjectState;
use crate::audio::asr::store::audio_error;
use duckdb::params;


#[tauri::command]
pub fn delete_audio_file(
    state: State<'_, ProjectState>,
    audio_id: String,
) -> Result<(), ErrorResponse> {
    let active = state.active.lock().map_err(|error| {
        audio_error(
            3013,
            "Unable to access the active project.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        audio_error(
            3014,
            "Please open a project before deleting audio.",
            "No active project was found.",
            ErrorPriority::Low,
        )
    })?;

    let deleted = project.connection
        .execute(
            "DELETE FROM audio_files WHERE id = ?",
            params![audio_id],
        )
        .map_err(|error| {
            audio_error(
                3015,
                "Unable to delete the audio file from your project.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    if deleted == 0 {
        return Err(audio_error(
            3016,
            "The audio file could not be found in this project.",
            format!("Audio ID not found: {audio_id}"),
            ErrorPriority::Medium,
        ));
    }

    Ok(())
}