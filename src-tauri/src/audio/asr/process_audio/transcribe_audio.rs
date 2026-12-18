use std::fs;

use duckdb::{Connection, params};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::audio::asr::WhisperState;
use crate::audio::asr::whisper::Transcription;
use crate::database::ProjectState;
use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};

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

/// Align transcript segments with the best-overlapping diarization segment.
///
/// This function is also intended to be called after diarization finishes,
/// so transcription and diarization can run in either order.
pub(crate) fn align_transcript_segments(
    connection: &Connection,
    audio_id: &str,
) -> Result<(), ErrorResponse> {
    let diarization_segments: Vec<(String, f64, f64)> = {
        let mut statement = connection
            .prepare(
                r#"
                SELECT id, start_time, end_time
                FROM diarization_segments
                WHERE audio_id = ?
                ORDER BY start_time
                "#,
            )
            .map_err(|error| {
                ErrorResponse::new(
                    2031,
                    "Unable to retrieve diarization segments for alignment.",
                    error.to_string(),
                    "whisper::alignment::diarization_query",
                    ErrorPriority::High,
                )
            })?;

        let mut rows = statement.query(params![audio_id]).map_err(|error| {
            ErrorResponse::new(
                2032,
                "Unable to query diarization segments.",
                error.to_string(),
                "whisper::alignment::diarization_rows",
                ErrorPriority::High,
            )
        })?;

        let mut segments = Vec::new();

        while let Some(row) = rows.next().map_err(|error| {
            ErrorResponse::new(
                2033,
                "Unable to read diarization segment.",
                error.to_string(),
                "whisper::alignment::diarization_row",
                ErrorPriority::High,
            )
        })? {
            let id: String = row.get(0).map_err(|error| {
                ErrorResponse::new(
                    2034,
                    "Unable to read diarization segment ID.",
                    error.to_string(),
                    "whisper::alignment::diarization_id",
                    ErrorPriority::High,
                )
            })?;

            let start: f64 = row.get(1).map_err(|error| {
                ErrorResponse::new(
                    2035,
                    "Unable to read diarization start time.",
                    error.to_string(),
                    "whisper::alignment::diarization_start",
                    ErrorPriority::High,
                )
            })?;

            let end: f64 = row.get(2).map_err(|error| {
                ErrorResponse::new(
                    2036,
                    "Unable to read diarization end time.",
                    error.to_string(),
                    "whisper::alignment::diarization_end",
                    ErrorPriority::High,
                )
            })?;

            segments.push((id, start, end));
        }

        segments
    };

    let transcript_segments: Vec<(String, f64, f64)> = {
        let mut statement = connection
            .prepare(
                r#"
                SELECT id, start_time, end_time
                FROM transcript_segments
                WHERE audio_id = ?
                ORDER BY start_time
                "#,
            )
            .map_err(|error| {
                ErrorResponse::new(
                    2037,
                    "Unable to retrieve transcript segments for alignment.",
                    error.to_string(),
                    "whisper::alignment::transcript_query",
                    ErrorPriority::High,
                )
            })?;

        let mut rows = statement.query(params![audio_id]).map_err(|error| {
            ErrorResponse::new(
                2038,
                "Unable to query transcript segments.",
                error.to_string(),
                "whisper::alignment::transcript_rows",
                ErrorPriority::High,
            )
        })?;

        let mut segments = Vec::new();

        while let Some(row) = rows.next().map_err(|error| {
            ErrorResponse::new(
                2039,
                "Unable to read transcript segment.",
                error.to_string(),
                "whisper::alignment::transcript_row",
                ErrorPriority::High,
            )
        })? {
            let id: String = row.get(0).map_err(|error| {
                ErrorResponse::new(
                    2040,
                    "Unable to read transcript segment ID.",
                    error.to_string(),
                    "whisper::alignment::transcript_id",
                    ErrorPriority::High,
                )
            })?;

            let start: f64 = row.get(1).map_err(|error| {
                ErrorResponse::new(
                    2041,
                    "Unable to read transcript start time.",
                    error.to_string(),
                    "whisper::alignment::transcript_start",
                    ErrorPriority::High,
                )
            })?;

            let end: f64 = row.get(2).map_err(|error| {
                ErrorResponse::new(
                    2042,
                    "Unable to read transcript end time.",
                    error.to_string(),
                    "whisper::alignment::transcript_end",
                    ErrorPriority::High,
                )
            })?;

            segments.push((id, start, end));
        }

        segments
    };

    let mut update_statement = connection
        .prepare(
            r#"
            UPDATE transcript_segments
            SET diarization_segment_id = ?
            WHERE id = ?
            "#,
        )
        .map_err(|error| {
            ErrorResponse::new(
                2043,
                "Unable to prepare transcript alignment update.",
                error.to_string(),
                "whisper::alignment::update_prepare",
                ErrorPriority::High,
            )
        })?;

    for (transcript_id, transcript_start, transcript_end) in transcript_segments {
        let best_match = diarization_segments
            .iter()
            .filter_map(|(diarization_id, diarization_start, diarization_end)| {
                let overlap_start = transcript_start.max(*diarization_start);
                let overlap_end = transcript_end.min(*diarization_end);

                let overlap = overlap_end - overlap_start;

                if overlap > 0.0 {
                    Some((diarization_id, overlap))
                } else {
                    None
                }
            })
            .max_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal))
            .map(|(id, _)| id.clone());

        update_statement
            .execute(params![best_match, transcript_id])
            .map_err(|error| {
                ErrorResponse::new(
                    2044,
                    "Unable to align transcript with its speaker.",
                    error.to_string(),
                    "whisper::alignment::update",
                    ErrorPriority::High,
                )
            })?;
    }

    Ok(())
}

#[tauri::command]
pub async fn transcribe_audio(
    app: AppHandle,
    audio_id: String,
    language: Option<String>,
    state: State<'_, WhisperState>,
    project_state: State<'_, ProjectState>,
) -> Result<Transcription, ErrorResponse> {
    emit_transcription_progress(
        &app,
        &audio_id,
        "retrieving",
        "Retrieving audio from the project database.",
        Some(5.0),
    );

    let (audio_data, file_format, project_path) = {
        let active = project_state.active.lock().map_err(|error| {
            ErrorResponse::new(
                2009,
                "Unable to access the active project.",
                error.to_string(),
                "whisper::transcribe::project_lock",
                ErrorPriority::Severe,
            )
        })?;

        let project = active.as_ref().ok_or_else(|| {
            ErrorResponse::new(
                2010,
                "Please open a project before transcribing audio.",
                "No active project was found.",
                "whisper::transcribe::project",
                ErrorPriority::Medium,
            )
        })?;

        let mut statement = project
            .connection
            .prepare("SELECT audio_data, file_format FROM audio_files WHERE id = ?")
            .map_err(|error| {
                ErrorResponse::new(
                    2011,
                    "Unable to access stored audio.",
                    error.to_string(),
                    "whisper::transcribe::query",
                    ErrorPriority::High,
                )
            })?;

        let mut rows = statement.query(params![audio_id]).map_err(|error| {
            ErrorResponse::new(
                2012,
                "Unable to retrieve stored audio.",
                error.to_string(),
                "whisper::transcribe::rows",
                ErrorPriority::High,
            )
        })?;

        let row = rows.next().map_err(|error| {
            ErrorResponse::new(
                2013,
                "Unable to read stored audio.",
                error.to_string(),
                "whisper::transcribe::row",
                ErrorPriority::High,
            )
        })?;

        let row = row.ok_or_else(|| {
            ErrorResponse::new(
                2014,
                "The selected audio could not be found.",
                format!("Audio ID not found: {audio_id}"),
                "whisper::transcribe::missing_audio",
                ErrorPriority::Medium,
            )
        })?;

        let audio_data: Vec<u8> = row.get(0).map_err(|error| {
            ErrorResponse::new(
                2015,
                "Unable to read audio data.",
                error.to_string(),
                "whisper::transcribe::blob",
                ErrorPriority::High,
            )
        })?;

        let file_format: String = row.get(1).map_err(|error| {
            ErrorResponse::new(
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

    let model_state = state.model.clone();
    let transcription_language = language.clone();
    let progress_app = app.clone();
    let progress_audio_id = audio_id.clone();

    let whisper_output = tauri::async_runtime::spawn_blocking(move || {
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
            ErrorResponse::new(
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

        let whisper = WhisperState { model: model_state };

        let result = whisper.transcribe(temporary_path.clone(), transcription_language);

        let _ = fs::remove_file(&temporary_path);

        result
    })
    .await
    .map_err(|error| {
        ErrorResponse::new(
            2018,
            "Audio transcription was interrupted.",
            error.to_string(),
            "whisper::transcribe::blocking",
            ErrorPriority::High,
        )
    })??;

    let transcription_text = whisper_output.text;
    let transcript_segments = whisper_output.segments;
    println!(
        "[WHISPER] Transcript text length: {}",
        transcription_text.len()
    );

    println!(
        "[WHISPER] Timestamped segments returned: {}",
        transcript_segments.len()
    );

    if let Some(first) = transcript_segments.first() {
        println!(
            "[WHISPER] First segment: {:.2}s - {:.2}s | {}",
            first.start, first.end, first.text
        );
    }
    let detected_language = whisper_output.language.or(language);

    emit_transcription_progress(
        &app,
        &audio_id,
        "saving",
        "Transcription finished. Saving timestamped transcript segments.",
        Some(90.0),
    );

    let active = project_state.active.lock().map_err(|error| {
        ErrorResponse::new(
            2019,
            "Unable to access the active project.",
            error.to_string(),
            "whisper::transcribe::save_lock",
            ErrorPriority::Severe,
        )
    })?;

    let project = active.as_ref().ok_or_else(|| {
        ErrorResponse::new(
            2020,
            "The project was closed before transcription could be saved.",
            "No active project was found.",
            "whisper::transcribe::save_project",
            ErrorPriority::High,
        )
    })?;

    if project.path != project_path {
        return Err(ErrorResponse::new(
            2021,
            "The active project changed during transcription.",
            "The transcription was not saved to a different project.",
            "whisper::transcribe::project_changed",
            ErrorPriority::High,
        ));
    }

    project
        .connection
        .execute_batch(
            r#"
        CREATE TABLE IF NOT EXISTS transcriptions (
            id VARCHAR PRIMARY KEY,
            audio_id VARCHAR NOT NULL,
            text TEXT NOT NULL,
            language VARCHAR,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        "#,
        )
        .map_err(|error| {
            ErrorResponse::new(
                2022,
                "Unable to initialize transcription storage.",
                error.to_string(),
                "whisper::transcribe::table",
                ErrorPriority::High,
            )
        })?;

    let existing_id: Option<String> =
        {
            let mut statement = project.connection.prepare(
            "SELECT id FROM transcriptions WHERE audio_id = ? ORDER BY created_at DESC LIMIT 1",
        ).map_err(|error| {
            ErrorResponse::new(
                2023,
                "Unable to find the existing transcription.",
                error.to_string(),
                "whisper::transcribe::existing_query",
                ErrorPriority::High,
            )
        })?;

            let mut rows = statement.query(params![audio_id]).map_err(|error| {
                ErrorResponse::new(
                    2024,
                    "Unable to retrieve the existing transcription.",
                    error.to_string(),
                    "whisper::transcribe::existing_rows",
                    ErrorPriority::High,
                )
            })?;

            match rows.next().map_err(|error| {
                ErrorResponse::new(
                    2025,
                    "Unable to read the existing transcription.",
                    error.to_string(),
                    "whisper::transcribe::existing_row",
                    ErrorPriority::High,
                )
            })? {
                Some(row) => Some(row.get(0).map_err(|error| {
                    ErrorResponse::new(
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
        project
            .connection
            .execute(
                r#"
            UPDATE transcriptions
            SET text = ?, language = ?, created_at = CURRENT_TIMESTAMP
            WHERE id = ?
            "#,
                params![transcription_text, detected_language, existing_id],
            )
            .map_err(|error| {
                ErrorResponse::new(
                    2027,
                    "Unable to update the saved transcription.",
                    error.to_string(),
                    "whisper::transcribe::update",
                    ErrorPriority::High,
                )
            })?;

        project
            .connection
            .execute(
                "DELETE FROM transcriptions WHERE audio_id = ? AND id <> ?",
                params![audio_id, existing_id],
            )
            .map_err(|error| {
                ErrorResponse::new(
                    2028,
                    "Unable to clean up duplicate transcriptions.",
                    error.to_string(),
                    "whisper::transcribe::duplicates",
                    ErrorPriority::High,
                )
            })?;

        existing_id
    } else {
        let new_id: String = project
            .connection
            .query_row("SELECT uuid()::VARCHAR", [], |row| row.get(0))
            .map_err(|error| {
                ErrorResponse::new(
                    2029,
                    "Unable to generate a transcription identifier.",
                    error.to_string(),
                    "whisper::transcribe::id",
                    ErrorPriority::High,
                )
            })?;

        project
            .connection
            .execute(
                r#"
            INSERT INTO transcriptions (
                id,
                audio_id,
                text,
                language
            )
            VALUES (?, ?, ?, ?)
            "#,
                params![new_id, audio_id, transcription_text, detected_language],
            )
            .map_err(|error| {
                ErrorResponse::new(
                    2030,
                    "Unable to save transcription to your project.",
                    error.to_string(),
                    "whisper::transcribe::insert",
                    ErrorPriority::High,
                )
            })?;

        new_id
    };

    // Replace the previous timestamped transcript segments.
    project
        .connection
        .execute(
            "DELETE FROM transcript_segments WHERE audio_id = ?",
            params![audio_id],
        )
        .map_err(|error| {
            ErrorResponse::new(
                2045,
                "Unable to replace previous transcript segments.",
                error.to_string(),
                "whisper::transcribe::delete_segments",
                ErrorPriority::High,
            )
        })?;

    for segment in transcript_segments {
        let segment_id = uuid::Uuid::new_v4().to_string();

        project
            .connection
            .execute(
                r#"
            INSERT INTO transcript_segments (
                id,
                audio_id,
                diarization_segment_id,
                text,
                start_time,
                end_time
            )
            VALUES (?, ?, NULL, ?, ?, ?)
            "#,
                params![
                    segment_id,
                    audio_id,
                    segment.text,
                    segment.start,
                    segment.end
                ],
            )
            .map_err(|error| {
                ErrorResponse::new(
                    2046,
                    "Unable to save timestamped transcript segment.",
                    error.to_string(),
                    "whisper::transcribe::insert_segment",
                    ErrorPriority::High,
                )
            })?;
    }

    // If diarization already exists, align immediately.
    align_transcript_segments(&project.connection, &audio_id)?;

    emit_transcription_progress(
        &app,
        &audio_id,
        "completed",
        "Transcription and timestamped segments successfully saved.",
        Some(100.0),
    );

    Ok(Transcription {
        id: transcription_id,
        audio_id,
        text: transcription_text,
        language: detected_language,
    })
}
