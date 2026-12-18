use duckdb::params;
use tauri::State;
use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};
use crate::audio::asr::whisper::Transcription;
use crate::database::ProjectState;


#[tauri::command]
pub fn get_transcription(
    audio_id: String,
    project_state: State<'_, ProjectState>,
) -> Result<Option<Transcription>, ErrorResponse> {
    let active = project_state.active.lock().map_err(|error| {
        ErrorResponse::new(
            2031,
            "Unable to access the active project.",
            error.to_string(),
            "whisper::get_transcription::lock",
            ErrorPriority::Severe,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        ErrorResponse::new(
            2032,
            "Please open a project before retrieving its transcription.",
            "No active project was found.",
            "whisper::get_transcription::project",
            ErrorPriority::Medium,
        )
    })?;

    // Older projects might not have a transcription table yet.
    let table_exists: bool = project
        .connection
        .query_row(
            r#"
            SELECT COUNT(*) > 0
            FROM information_schema.tables
            WHERE table_name = 'transcriptions'
            "#,
            [],
            |row| row.get(0),
        )
        .map_err(|error| {
            ErrorResponse::new(
                2033,
                "Unable to check transcription storage.",
                error.to_string(),
                "whisper::get_transcription::table_check",
                ErrorPriority::High,
            )
        })?;

    if !table_exists {
        return Ok(None);
    }

    let mut statement = project
        .connection
        .prepare(
            r#"
            SELECT id, audio_id, text, language
            FROM transcriptions
            WHERE audio_id = ?
            ORDER BY created_at DESC
            LIMIT 1
            "#,
        )
        .map_err(|error| {
            ErrorResponse::new(
                2034,
                "Unable to access the saved transcription.",
                error.to_string(),
                "whisper::get_transcription::query",
                ErrorPriority::High,
            )
        })?;

    let mut rows = statement.query(params![audio_id]).map_err(|error| {
        ErrorResponse::new(
            2035,
            "Unable to retrieve the saved transcription.",
            error.to_string(),
            "whisper::get_transcription::rows",
            ErrorPriority::High,
        )
    })?;

    let Some(row) = rows.next().map_err(|error| {
        ErrorResponse::new(
            2036,
            "Unable to read the saved transcription.",
            error.to_string(),
            "whisper::get_transcription::row",
            ErrorPriority::High,
        )
    })? else {
        return Ok(None);
    };

    let transcription = Transcription {
        id: row.get(0).map_err(|error| {
            ErrorResponse::new(
                2037,
                "Unable to read the transcription identifier.",
                error.to_string(),
                "whisper::get_transcription::id",
                ErrorPriority::High,
            )
        })?,

        audio_id: row.get(1).map_err(|error| {
            ErrorResponse::new(
                2038,
                "Unable to read the transcription audio identifier.",
                error.to_string(),
                "whisper::get_transcription::audio_id",
                ErrorPriority::High,
            )
        })?,

        text: row.get(2).map_err(|error| {
            ErrorResponse::new(
                2039,
                "Unable to read the transcription text.",
                error.to_string(),
                "whisper::get_transcription::text",
                ErrorPriority::High,
            )
        })?,

        language: row.get(3).map_err(|error| {
            ErrorResponse::new(
                2040,
                "Unable to read the transcription language.",
                error.to_string(),
                "whisper::get_transcription::language",
                ErrorPriority::High,
            )
        })?,
    };

    Ok(Some(transcription))
}