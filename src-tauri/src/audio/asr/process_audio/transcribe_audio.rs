
use std::fs;

use duckdb::params;
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::audio::asr::WhisperState;
use crate::audio::asr::whisper::Transcription;
use crate::database::ProjectState;
use crate::error::{ErrorCode, ErrorPriority};


#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct TranscriptionProgress {
    audio_id: String,
    stage: String,
    message: String,
    progress: Option<f32>,
}

fn emit_transcription_progress(
    app: &AppHandle,
    audio_id: &str,
    stage: &str,
    message: &str,
    progress: Option<f32>,
) {
    let payload = TranscriptionProgress {
        audio_id: audio_id.to_string(),
        stage: stage.to_string(),
        message: message.to_string(),
        progress,
    };

    if let Err(error) = app.emit("transcription-progress", payload) {
        eprintln!("[ASR] Failed to emit transcription event: {error}");
    }
}

#[tauri::command]
pub async fn transcribe_audio(
    app: AppHandle,
    audio_id: String,
    language: Option<String>,
    state: State<'_, WhisperState>,
    project_state: State<'_, ProjectState>,
) -> Result<Transcription, ErrorCode> {
    emit_transcription_progress(
        &app,
        &audio_id,
        "retrieving",
        "Retrieving audio from the project database.",
        Some(5.0),
    );

    // Retrieve audio from the active project.
    let (audio_data, file_format, project_path) = {
        let active = project_state.active.lock().map_err(|error| {
            ErrorCode::new(
                2009,
                "Unable to access the active project.",
                error.to_string(),
                "whisper::transcribe::project_lock",
                ErrorPriority::Severe,
            )
        })?;

        let project = active.as_ref().ok_or_else(|| {
            ErrorCode::new(
                2010,
                "Please open a project before transcribing audio.",
                "No active project was found.",
                "whisper::transcribe::project",
                ErrorPriority::Medium,
            )
        })?;

        let mut statement = project.connection
            .prepare(
                "SELECT audio_data, file_format FROM audio_files WHERE id = ?",
            )
            .map_err(|error| {
                ErrorCode::new(
                    2011,
                    "Unable to access stored audio.",
                    error.to_string(),
                    "whisper::transcribe::query",
                    ErrorPriority::High,
                )
            })?;

        let mut rows = statement.query(params![audio_id]).map_err(|error| {
            ErrorCode::new(
                2012,
                "Unable to retrieve stored audio.",
                error.to_string(),
                "whisper::transcribe::rows",
                ErrorPriority::High,
            )
        })?;

        let row = rows.next().map_err(|error| {
            ErrorCode::new(
                2013,
                "Unable to read stored audio.",
                error.to_string(),
                "whisper::transcribe::row",
                ErrorPriority::High,
            )
        })?;

        let row = row.ok_or_else(|| {
            ErrorCode::new(
                2014,
                "The selected audio could not be found.",
                format!("Audio ID not found: {audio_id}"),
                "whisper::transcribe::missing_audio",
                ErrorPriority::Medium,
            )
        })?;

        let audio_data: Vec<u8> = row.get(0).map_err(|error| {
            ErrorCode::new(
                2015,
                "Unable to read audio data.",
                error.to_string(),
                "whisper::transcribe::blob",
                ErrorPriority::High,
            )
        })?;

        let file_format: String = row.get(1).map_err(|error| {
            ErrorCode::new(
                2016,
                "Unable to read audio format.",
                error.to_string(),
                "whisper::transcribe::format",
                ErrorPriority::High,
            )
        })?;

        (audio_data, file_format, project.path.clone())
    };

    emit_transcription_progress(
        &app,
        &audio_id,
        "preparing",
        "Audio retrieved. Preparing the transcription process.",
        Some(10.0),
    );

    // Run Whisper outside the async runtime thread.
    let model_state = state.model.clone();
    let transcription_language = language.clone();
    let progress_app = app.clone();
    let progress_audio_id = audio_id.clone();

    let transcription_text = tauri::async_runtime::spawn_blocking(move || {
        let extension = if !file_format.is_empty()
            && file_format
                .chars()
                .all(|character| character.is_ascii_alphanumeric())
        {
            file_format
        } else {
            "audio".to_string()
        };

        let temporary_path = std::env::temp_dir().join(format!(
            "nautarium-{}-{}.{}",
            std::process::id(),
            uuid::Uuid::new_v4(),
            extension,
        ));

        fs::write(&temporary_path, audio_data).map_err(|error| {
            ErrorCode::new(
                2017,
                "Unable to prepare audio for transcription.",
                error.to_string(),
                "whisper::transcribe::temporary_file",
                ErrorPriority::High,
            )
        })?;

        emit_transcription_progress(
            &progress_app,
            &progress_audio_id,
            "transcribing",
            "Whisper is processing your audio. This may take some time.",
            Some(15.0),
        );

        let whisper = WhisperState {
            model: model_state,
        };

        let result = whisper.transcribe(
            temporary_path.clone(),
            transcription_language,
        );

        let _ = fs::remove_file(&temporary_path);

        result
    })
    .await
    .map_err(|error| {
        ErrorCode::new(
            2018,
            "Audio transcription was interrupted.",
            error.to_string(),
            "whisper::transcribe::blocking",
            ErrorPriority::High,
        )
    })??;

    emit_transcription_progress(
        &app,
        &audio_id,
        "saving",
        "Transcription finished. Saving the transcript to your project.",
        Some(90.0),
    );

    let active = project_state.active.lock().map_err(|error| {
        ErrorCode::new(
            2019,
            "Unable to access the active project.",
            error.to_string(),
            "whisper::transcribe::save_lock",
            ErrorPriority::Severe,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        ErrorCode::new(
            2020,
            "The project was closed before transcription could be saved.",
            "No active project was found.",
            "whisper::transcribe::save_project",
            ErrorPriority::High,
        )
    })?;

    if project.path != project_path {
        return Err(ErrorCode::new(
            2021,
            "The active project changed during transcription.",
            "The transcription was not saved to a different project.",
            "whisper::transcribe::project_changed",
            ErrorPriority::High,
        ));
    }

    project.connection.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS transcriptions (
            id VARCHAR PRIMARY KEY,
            audio_id VARCHAR NOT NULL,
            text TEXT NOT NULL,
            language VARCHAR,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        "#,
    ).map_err(|error| {
        ErrorCode::new(
            2022,
            "Unable to initialize transcription storage.",
            error.to_string(),
            "whisper::transcribe::table",
            ErrorPriority::High,
        )
    })?;

    // Find an existing transcription for this audio.
    let existing_id: Option<String> = {
        let mut statement = project.connection.prepare(
            "SELECT id FROM transcriptions WHERE audio_id = ? ORDER BY created_at DESC LIMIT 1",
        ).map_err(|error| {
            ErrorCode::new(
                2023,
                "Unable to find the existing transcription.",
                error.to_string(),
                "whisper::transcribe::existing_query",
                ErrorPriority::High,
            )
        })?;

        let mut rows = statement.query(params![audio_id]).map_err(|error| {
            ErrorCode::new(
                2024,
                "Unable to retrieve the existing transcription.",
                error.to_string(),
                "whisper::transcribe::existing_rows",
                ErrorPriority::High,
            )
        })?;

        match rows.next().map_err(|error| {
            ErrorCode::new(
                2025,
                "Unable to read the existing transcription.",
                error.to_string(),
                "whisper::transcribe::existing_row",
                ErrorPriority::High,
            )
        })? {
            Some(row) => Some(row.get(0).map_err(|error| {
                ErrorCode::new(
                    2026,
                    "Unable to read the transcription identifier.",
                    error.to_string(),
                    "whisper::transcribe::existing_id",
                    ErrorPriority::High,
                )
            })?),
            None => None,
        }
    };

    let transcription_id = if let Some(existing_id) = existing_id {
        // Update the existing record.
        project.connection.execute(
            r#"
            UPDATE transcriptions
            SET text = ?, language = ?, created_at = CURRENT_TIMESTAMP
            WHERE id = ?
            "#,
            params![
                transcription_text,
                language,
                existing_id
            ],
        ).map_err(|error| {
            ErrorCode::new(
                2027,
                "Unable to update the saved transcription.",
                error.to_string(),
                "whisper::transcribe::update",
                ErrorPriority::High,
            )
        })?;

        // Remove any older duplicate records for this audio.
        project.connection.execute(
            "DELETE FROM transcriptions WHERE audio_id = ? AND id <> ?",
            params![audio_id, existing_id],
        ).map_err(|error| {
            ErrorCode::new(
                2028,
                "Unable to clean up duplicate transcriptions.",
                error.to_string(),
                "whisper::transcribe::duplicates",
                ErrorPriority::High,
            )
        })?;

        existing_id
    } else {
        let new_id: String = project.connection.query_row(
            "SELECT uuid()::VARCHAR",
            [],
            |row| row.get(0),
        ).map_err(|error| {
            ErrorCode::new(
                2029,
                "Unable to generate a transcription identifier.",
                error.to_string(),
                "whisper::transcribe::id",
                ErrorPriority::High,
            )
        })?;

        project.connection.execute(
            r#"
            INSERT INTO transcriptions (
                id,
                audio_id,
                text,
                language
            )
            VALUES (?, ?, ?, ?)
            "#,
            params![
                new_id,
                audio_id,
                transcription_text,
                language
            ],
        ).map_err(|error| {
            ErrorCode::new(
                2030,
                "Unable to save transcription to your project.",
                error.to_string(),
                "whisper::transcribe::insert",
                ErrorPriority::High,
            )
        })?;

        new_id
    };

    emit_transcription_progress(
        &app,
        &audio_id,
        "completed",
        "Transcription successfully saved to your project.",
        Some(100.0),
    );

    Ok(Transcription {
        id: transcription_id,
        audio_id,
        text: transcription_text,
        language,
    })
}
