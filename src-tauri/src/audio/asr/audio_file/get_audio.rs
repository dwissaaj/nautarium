use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};
use tauri::State;
use crate::ProjectState;
use crate::audio::asr::store::audio_error;
use crate::audio::asr::store::AudioFileMetadata;

#[tauri::command]
pub fn get_audio_file(
    state: State<'_, ProjectState>,
) -> Result<Option<AudioFileMetadata>, ErrorResponse> {
    let active = state.active.lock().map_err(|error| {
        audio_error(
            3024,
            "Unable to access the active project.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        audio_error(
            3025,
            "Please open a project before retrieving audio.",
            "No active project was found.",
            ErrorPriority::Low,
        )
    })?;

    // Older projects may not have an audio_files table yet.
    let table_exists: i64 = project.connection
        .query_row(
            r#"
            SELECT COUNT(*)
            FROM information_schema.tables
            WHERE table_name = 'audio_files'
            "#,
            [],
            |row| row.get(0),
        )
        .map_err(|error| {
            audio_error(
                3026,
                "Unable to check the project's audio storage.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    if table_exists == 0 {
        return Ok(None);
    }

    let mut statement = project.connection
        .prepare(
            r#"
            SELECT id, file_name, file_format, file_size
            FROM audio_files
            ORDER BY created_at DESC
            LIMIT 1
            "#,
        )
        .map_err(|error| {
            audio_error(
                3027,
                "Unable to retrieve audio information.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    let mut rows = statement.query([]).map_err(|error| {
        audio_error(
            3028,
            "Unable to read the project's audio information.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    match rows.next().map_err(|error| {
        audio_error(
            3029,
            "Unable to read the saved audio record.",
            error.to_string(),
            ErrorPriority::High,
        )
    })? {
        Some(row) => {
            let metadata = AudioFileMetadata {
                id: row.get(0).map_err(|error| {
                    audio_error(
                        3030,
                        "Unable to read the audio identifier.",
                        error.to_string(),
                        ErrorPriority::High,
                    )
                })?,
                file_name: row.get(1).map_err(|error| {
                    audio_error(
                        3031,
                        "Unable to read the audio filename.",
                        error.to_string(),
                        ErrorPriority::High,
                    )
                })?,
                file_format: row.get(2).map_err(|error| {
                    audio_error(
                        3032,
                        "Unable to read the audio format.",
                        error.to_string(),
                        ErrorPriority::High,
                    )
                })?,
                file_size: row.get(3).map_err(|error| {
                    audio_error(
                        3033,
                        "Unable to read the audio file size.",
                        error.to_string(),
                        ErrorPriority::High,
                    )
                })?,
            };

            Ok(Some(metadata))
        }
        None => Ok(None),
    }
}
