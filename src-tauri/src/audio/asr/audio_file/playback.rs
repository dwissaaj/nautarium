use std::fs;
use std::path::PathBuf;

use duckdb::params;
use tauri::{AppHandle, Manager, State};

use crate::audio::asr::store::audio_error;
use crate::response::error_code::error_response::{
    ErrorPriority,
    ErrorResponse,
};
use crate::ProjectState;

#[tauri::command]
pub fn get_audio_playback_source(
    app: AppHandle,
    state: State<'_, ProjectState>,
    audio_id: String,
) -> Result<String, ErrorResponse> {
    let active = state.active.lock().map_err(|error| {
        audio_error(
            3040,
            "Unable to access the active project.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        audio_error(
            3041,
            "Please open a project before playing audio.",
            "No active project was found.",
            ErrorPriority::Low,
        )
    })?;

    let (file_name, audio_data): (String, Vec<u8>) = project.connection
        .query_row(
            r#"
            SELECT file_name, audio_data
            FROM audio_files
            WHERE id = ?
            "#,
            params![audio_id],
            |row| {
                Ok((
                    row.get(0)?,
                    row.get(1)?,
                ))
            },
        )
        .map_err(|error| {
            audio_error(
                3042,
                "Unable to retrieve the original audio.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    let cache_dir = app.path().app_cache_dir().map_err(|error| {
        audio_error(
            3043,
            "Unable to access the audio cache directory.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let playback_dir = cache_dir.join("audio-playback");

    fs::create_dir_all(&playback_dir).map_err(|error| {
        audio_error(
            3044,
            "Unable to create the audio playback directory.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let safe_name = PathBuf::from(file_name)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("recording")
        .to_string();

    let output_path = playback_dir.join(format!(
        "{}_{}",
        audio_id,
        safe_name
    ));

    fs::write(&output_path, audio_data).map_err(|error| {
        audio_error(
            3045,
            "Unable to prepare the audio for playback.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    Ok(output_path.to_string_lossy().to_string())
}