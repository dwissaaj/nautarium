
use std::fs;
use std::path::Path;

use duckdb::params;
use tauri::State;

use crate::database::ProjectState;
use crate::error::{ErrorCode, ErrorPriority};

const MAX_AUDIO_SIZE: u64 = 4 * 1024 * 1024 * 1024;

fn audio_error(
    code: u32,
    describe: &str,
    error_log: impl Into<String>,
    priority: ErrorPriority,
) -> ErrorCode {
    ErrorCode::new(
        code,
        describe,
        error_log,
        "audio::store",
        priority,
    )
}

#[tauri::command]
pub fn store_audio_file(
    state: State<'_, ProjectState>,
    audio_path: String,
) -> Result<String, ErrorCode> {
    let path = Path::new(&audio_path);

    if !path.is_file() {
        return Err(audio_error(
            3001,
            "The selected audio file does not exist.",
            format!("Invalid audio path: {audio_path}"),
            ErrorPriority::Medium,
        ));
    }

    let metadata = fs::metadata(path).map_err(|error| {
        audio_error(
            3002,
            "Unable to read audio file information.",
            error.to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let file_size = metadata.len();

    if file_size == 0 {
        return Err(audio_error(
            3003,
            "The selected audio file is empty.",
            format!("Empty audio file: {audio_path}"),
            ErrorPriority::Low,
        ));
    }

    if file_size >= MAX_AUDIO_SIZE {
        return Err(audio_error(
            3004,
            "The audio file exceeds the supported 4 GB limit.",
            format!("Audio file size: {file_size} bytes"),
            ErrorPriority::Medium,
        ));
    }

    let file_name = path
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| {
            audio_error(
                3005,
                "The audio filename is invalid.",
                format!("Invalid filename: {audio_path}"),
                ErrorPriority::Low,
            )
        })?
        .to_string();

    let file_format = path
        .extension()
        .and_then(|extension| extension.to_str())
        .unwrap_or("unknown")
        .to_lowercase();

    let audio_data = fs::read(path).map_err(|error| {
        audio_error(
            3006,
            "Unable to read the selected audio file.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let file_size = i64::try_from(file_size).map_err(|error| {
        audio_error(
            3007,
            "Unable to process the audio file size.",
            error.to_string(),
            ErrorPriority::Medium,
        )
    })?;

    let active = state.active.lock().map_err(|error| {
        audio_error(
            3008,
            "Unable to access the active project.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        audio_error(
            3009,
            "Please open a project before importing audio.",
            "No active project was found.",
            ErrorPriority::Low,
        )
    })?;

    project.connection
        .execute_batch(
            r#"
            CREATE TABLE IF NOT EXISTS audio_files (
                id VARCHAR PRIMARY KEY,
                file_name VARCHAR NOT NULL,
                file_format VARCHAR,
                file_size BIGINT NOT NULL,
                audio_data BLOB NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            "#,
        )
        .map_err(|error| {
            audio_error(
                3010,
                "Unable to initialize audio storage.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    let audio_id: String = project.connection
        .query_row(
            "SELECT uuid()::VARCHAR",
            [],
            |row| row.get(0),
        )
        .map_err(|error| {
            audio_error(
                3011,
                "Unable to generate an audio identifier.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    project.connection
        .execute(
            r#"
            INSERT INTO audio_files (
                id,
                file_name,
                file_format,
                file_size,
                audio_data
            )
            VALUES (?, ?, ?, ?, ?)
            "#,
            params![
                audio_id,
                file_name,
                file_format,
                file_size,
                audio_data
            ],
        )
        .map_err(|error| {
            audio_error(
                3012,
                "Unable to save the audio file to your project.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    Ok(audio_id)
}


#[tauri::command]
pub fn delete_audio_file(
    state: State<'_, ProjectState>,
    audio_id: String,
) -> Result<(), ErrorCode> {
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