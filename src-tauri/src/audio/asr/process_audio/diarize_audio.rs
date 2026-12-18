use crate::ProjectState;
use crate::audio::asr::process_audio::transcribe_audio::align_transcript_segments;
use crate::audio::asr::store::audio_error;
use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};
use crate::pyrust::PythonState;
use duckdb::params;
use serde_json::{Value, json};
use std::{
    fs,
    io::Write,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::State;

#[tauri::command]
pub async fn diarize_audio(
    state: State<'_, ProjectState>,
    python: State<'_, PythonState>,
    audio_id: String,
    num_speakers: Option<u32>,
) -> Result<Value, ErrorResponse> {
    // Retrieve audio data from the active project.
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

        project
            .connection
            .query_row(
                r#"
                SELECT file_format, audio_data
                FROM audio_files
                WHERE id = ?
                "#,
                params![&audio_id],
                |row| Ok((row.get::<_, String>(0)?, row.get::<_, Vec<u8>>(1)?)),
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

    // Validate the audio format.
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

    // Generate a unique temporary filename.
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

    // Write the audio BLOB to a temporary file.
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

    if let Err(error) = temporary_file.write_all(&audio_data) {
        drop(temporary_file);
        let _ = fs::remove_file(&temporary_path);

        return Err(audio_error(
            3021,
            "Unable to prepare audio for diarization.",
            error.to_string(),
            ErrorPriority::High,
        ));
    }

    drop(temporary_file);

    // Prepare the Python request.
    let request = json!({
        "action": "diarize_audio",
        "audio_path": temporary_path.to_string_lossy(),
        "num_speakers": num_speakers
    });

    // Clone the Python state for the blocking task.
    let python = python.inner().clone();

    // Run Python diarization outside the async runtime.
    let response = tauri::async_runtime::spawn_blocking(move || {
        let response = python.request(request);

        // Always attempt to remove the temporary audio file.
        let _ = fs::remove_file(&temporary_path);

        response
    })
    .await
    .map_err(|error| {
        audio_error(
            3029,
            "The diarization task failed.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?
    .map_err(|error| {
        audio_error(
            3022,
            "Speaker diarization failed.",
            error,
            ErrorPriority::High,
        )
    })?;

    // Extract diarization segments.
    let segments = response
        .get("segments")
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

    let segment_list = segments.as_array().ok_or_else(|| {
        audio_error(
            3023,
            "The diarization response was invalid.",
            "The segments value is not an array.",
            ErrorPriority::High,
        )
    })?;

    // Validate and collect unique speaker labels.
    let mut speakers: Vec<String> = Vec::new();

    for segment in segment_list {
        let start = segment.get("start").and_then(Value::as_f64);
        let end = segment.get("end").and_then(Value::as_f64);
        let speaker = segment.get("speaker").and_then(Value::as_str);

        match (start, end, speaker) {
            (Some(start), Some(end), Some(speaker))
                if start.is_finite()
                    && end.is_finite()
                    && start >= 0.0
                    && end > start
                    && !speaker.trim().is_empty() =>
            {
                if !speakers.iter().any(|existing| existing == speaker) {
                    speakers.push(speaker.to_string());
                }
            }
            _ => {
                return Err(audio_error(
                    3023,
                    "The diarization response contains invalid segments.",
                    segment.to_string(),
                    ErrorPriority::High,
                ));
            }
        }
    }

    // Save the diarization results to the active project.
    let mut active = state.active.lock().map_err(|error| {
        audio_error(
            3017,
            "Unable to access the active project.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    let project = active.as_mut().ok_or_else(|| {
        audio_error(
            3018,
            "Please open a project before saving diarization.",
            "No active project was found.",
            ErrorPriority::Low,
        )
    })?;

    let transaction = project.connection.transaction().map_err(|error| {
        audio_error(
            3024,
            "Unable to start the diarization database transaction.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    // Insert speakers without overwriting existing names or colors.
    for speaker_label in &speakers {
        let speaker_id = format!("{audio_id}::{speaker_label}");

        transaction
            .execute(
                r#"
                INSERT INTO speakers (
                    id,
                    audio_id,
                    speaker_label
                )
                VALUES (?, ?, ?)
                ON CONFLICT (audio_id, speaker_label) DO NOTHING
                "#,
                params![&speaker_id, &audio_id, speaker_label],
            )
            .map_err(|error| {
                audio_error(
                    3025,
                    "Unable to save detected speakers.",
                    error.to_string(),
                    ErrorPriority::High,
                )
            })?;
    }

    // Remove previous diarization segments for this audio.
    transaction
        .execute(
            "DELETE FROM diarization_segments WHERE audio_id = ?",
            params![&audio_id],
        )
        .map_err(|error| {
            audio_error(
                3026,
                "Unable to replace previous diarization segments.",
                error.to_string(),
                ErrorPriority::High,
            )
        })?;

    // Insert the newly detected segments.
    for (index, segment) in segment_list.iter().enumerate() {
        let start_time = segment["start"].as_f64().unwrap();
        let end_time = segment["end"].as_f64().unwrap();
        let speaker_label = segment["speaker"].as_str().unwrap();

        let speaker_id = format!("{audio_id}::{speaker_label}");
        let segment_id = format!("{audio_id}-diarization-{timestamp}-{index}");

        transaction
            .execute(
                r#"
                INSERT INTO diarization_segments (
                    id,
                    audio_id,
                    speaker_id,
                    start_time,
                    end_time
                )
                VALUES (?, ?, ?, ?, ?)
                "#,
                params![&segment_id, &audio_id, &speaker_id, start_time, end_time],
            )
            .map_err(|error| {
                audio_error(
                    3027,
                    "Unable to save diarization segments.",
                    error.to_string(),
                    ErrorPriority::High,
                )
            })?;
    }

    // Commit only after every speaker and segment has been saved.
    transaction.commit().map_err(|error| {
        audio_error(
            3028,
            "Unable to commit diarization results.",
            error.to_string(),
            ErrorPriority::High,
        )
    })?;

    // Align transcript segments with diarization results.
    align_transcript_segments(&project.connection, &audio_id)?;

    // Preserve the existing frontend response format.
    Ok(segments)
}