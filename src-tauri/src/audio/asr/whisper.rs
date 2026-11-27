use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use any_speech_to_text::{
    AudioInput,
    ModelType,
    SttConfig,
    SttModel,
    TranscriptionRequest,
    load_model,
};

use tauri::{
    AppHandle,
    Manager,
    State,
    path::BaseDirectory,
};

use crate::error::{ErrorCode, ErrorPriority};

pub struct WhisperState {
    model: Arc<Mutex<Option<Box<dyn SttModel>>>>,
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
    audio_path: String,
    language: Option<String>,
    state: State<'_, WhisperState>,
) -> Result<String, ErrorCode> {
    let state = state.model.clone();
    let audio_path = PathBuf::from(audio_path);

    tauri::async_runtime::spawn_blocking(move || {
        let state = WhisperState { model: state };
        state.transcribe(audio_path, language)
    })
    .await
    .map_err(|error| {
        ErrorCode::new(
            2008,
            "Audio transcription was interrupted.",
            error.to_string(),
            "whisper::transcribe::blocking",
            ErrorPriority::High,
        )
    })?
}