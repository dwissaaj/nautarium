use crate::error::{ErrorCode, ErrorPriority};
use tauri::State;
use crate::ProjectState;
use crate::audio::asr::store::audio_error;
use duckdb::params;
use crate::pyrust::PythonState;
use std::{
    fs,
    io::Write,
    time::{SystemTime, UNIX_EPOCH},
};
use serde_json::{json, Value};

#[tauri::command]
pub fn diarize_audio(
    state: State<'_, ProjectState>,
    python: State<'_, PythonState>,
    audio_id: String,
    num_speakers: Option<u32>,
) -> Result<Value, ErrorCode> {
    let (file_format, audio_data) = {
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
                "Please open a project before running diarization.",
                "No active project was found.",
                ErrorPriority::Low,
            )
        })?;

        project.connection
            .query_row(
                r#"
                SELECT file_format, audio_data
                FROM audio_files
                WHERE id = ?
                "#,
                params![audio_id],
                |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, Vec<u8>>(1)?,
                    ))
                },
            )
            .map_err(|error| {
                audio_error(
                    3019,
                    "Unable to retrieve the audio from this project.",
                    error.to_string(),
                    ErrorPriority::Medium,
                )
            })?
    };

    let extension = match file_format.as_str() {
        "wav" | "mp3" | "m4a" | "flac" | "ogg" => file_format.as_str(),
        _ => {
            return Err(audio_error(
                3020,
                "The audio format is not supported for diarization.",
                format!("Unsupported audio format: {file_format}"),
                ErrorPriority::Medium,
            ));
        }
    };

    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| {
            audio_error(
                3021,
                "Unable to create a temporary audio file.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?
        .as_nanos();

    let temporary_path = std::env::temp_dir().join(format!(
        "nautarium-{}-{timestamp}.{extension}",
        std::process::id()
    ));

    let mut temporary_file = fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&temporary_path)
        .map_err(|error| {
            audio_error(
                3021,
                "Unable to create a temporary audio file.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    temporary_file.write_all(&audio_data).map_err(|error| {
        audio_error(
            3021,
            "Unable to prepare audio for diarization.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    drop(temporary_file);

    let request = json!({
        "action": "diarize_audio",
        "audio_path": temporary_path.to_string_lossy(),
        "num_speakers": num_speakers
    });

    let response = python.request(request);

    // let _ = fs::remove_file(&temporary_path);

    let response = response.map_err(|error| {
        audio_error(
            3022,
            "Speaker diarization failed.",
            error,
            ErrorPriority::High,
        )
    })?;

    let segments = response.get("segments")
        .filter(|value| value.is_array())
        .cloned()
        .ok_or_else(|| {
            audio_error(
                3023,
                "The diarization response was invalid.",
                response.to_string(),
                ErrorPriority::High,
            )
        })?;

    Ok(segments)
}
