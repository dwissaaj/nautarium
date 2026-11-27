use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::sync::{
    atomic::{AtomicU64, Ordering},
    Arc,
    Mutex,
};
use std::time::{SystemTime, UNIX_EPOCH};

use any_speech_to_text::{
    load_model,
    AudioInput,
    ModelType,
    SttConfig,
    SttModel,
    TranscriptionRequest,
};

use duckdb::params;

use tauri::{
    path::BaseDirectory,
    AppHandle,
    Manager,
    State,
};

use crate::database::ProjectState;
use crate::error::{ErrorCode, ErrorPriority};

static TEMP_FILE_COUNTER: AtomicU64 = AtomicU64::new(0);

pub struct WhisperState {
    model: Arc<Mutex<Option<Box<dyn SttModel>>>>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Transcription {
    pub id: String,
    pub audio_id: String,
    pub text: String,
    pub language: Option<String>,
}

impl Default for WhisperState {
    fn default() -> Self {
        Self {
            model: Arc::new(Mutex::new(None)),
        }
    }
}

impl WhisperState {
    fn load(&self, model_path: PathBuf) -> Result<(), ErrorCode> {
        let mut model = self.model.lock().map_err(|error| {
            ErrorCode::new(
                2001,
                "Unable to access the Whisper model.",
                error.to_string(),
                "whisper::load::lock",
                ErrorPriority::Severe,
            )
        })?;

        if model.is_some() {
            return Ok(());
        }

        let config = SttConfig::new(ModelType::WhisperBase)
            .with_model_path(model_path.to_string_lossy().to_string())
            .with_preferred_runtime();

        let loaded_model = load_model(config).map_err(|error| {
            ErrorCode::new(
                2002,
                "Failed to load the Whisper model.",
                error.to_string(),
                "whisper::load::model",
                ErrorPriority::High,
            )
        })?;

        *model = Some(loaded_model);

        Ok(())
    }

    fn transcribe(
        &self,
        audio_path: PathBuf,
        language: Option<String>,
    ) -> Result<String, ErrorCode> {
        let model = self.model.lock().map_err(|error| {
            ErrorCode::new(
                2003,
                "Unable to access the Whisper model.",
                error.to_string(),
                "whisper::transcribe::lock",
                ErrorPriority::Severe,
            )
        })?;

        let model = model.as_ref().ok_or_else(|| {
            ErrorCode::new(
                2004,
                "Whisper model is not loaded. Please load the model first.",
                "Model state contains None.",
                "whisper::transcribe::model",
                ErrorPriority::High,
            )
        })?;

        let mut request = TranscriptionRequest::new(
            AudioInput::from_file(audio_path),
        );

        if let Some(language) = language {
            request = request.with_language(language);
        }

        let result = model.transcribe(&request).map_err(|error| {
            ErrorCode::new(
                2005,
                "Failed to transcribe the audio file.",
                error.to_string(),
                "whisper::transcribe::inference",
                ErrorPriority::High,
            )
        })?;

        Ok(result.text)
    }
}

#[tauri::command]
pub async fn load_whisper(
    app: AppHandle,
    state: State<'_, WhisperState>,
) -> Result<(), ErrorCode> {
    let model_path = app
        .path()
        .resolve(
            "models/audio/whisper-base",
            BaseDirectory::Resource,
        )
        .map_err(|error| {
            ErrorCode::new(
                2006,
                "Unable to locate the Whisper model files.",
                error.to_string(),
                "whisper::load::resource",
                ErrorPriority::Severe,
            )
        })?;

    let state = state.model.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let state = WhisperState { model: state };
        state.load(model_path)
    })
    .await
    .map_err(|error| {
        ErrorCode::new(
            2007,
            "Whisper model loading was interrupted.",
            error.to_string(),
            "whisper::load::blocking",
            ErrorPriority::High,
        )
    })?
}

#[tauri::command]
pub async fn transcribe_audio(
    audio_id: String,
    language: Option<String>,
    state: State<'_, WhisperState>,
    project_state: State<'_, ProjectState>,
) -> Result<Transcription, ErrorCode> {
    // Retrieve the audio from the active project.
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

    // Run Whisper outside the async runtime thread.
    let model_state = state.model.clone();
    let transcription_language = language.clone();

    let transcription_text = tauri::async_runtime::spawn_blocking(move || {
        let extension = if !file_format.is_empty()
            && file_format.chars().all(|character| character.is_ascii_alphanumeric())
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

    // Save the generated text into the same project.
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

    let transcription_id: String = project.connection.query_row(
        "SELECT uuid()::VARCHAR",
        [],
        |row| row.get(0),
    ).map_err(|error| {
        ErrorCode::new(
            2023,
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
            transcription_id,
            audio_id,
            transcription_text,
            language
        ],
    ).map_err(|error| {
        ErrorCode::new(
            2024,
            "Unable to save transcription to your project.",
            error.to_string(),
            "whisper::transcribe::insert",
            ErrorPriority::High,
        )
    })?;

    Ok(Transcription {
        id: transcription_id,
        audio_id,
        text: transcription_text,
        language,
    })
}