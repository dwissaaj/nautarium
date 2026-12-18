
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

use any_speech_to_text::{
    load_model,
    AudioInput,
    ModelType,
    SttConfig,
    SttModel,
    TimestampGranularity,
    TranscriptionRequest,
};

use serde::Serialize;
use tauri::{
    path::BaseDirectory,
    AppHandle,
    Manager,
    State,
};

use crate::response::error_code::error_response::{ErrorResponse,ErrorPriority};

pub struct WhisperState {
    pub(crate) model: Arc<Mutex<Option<Box<dyn SttModel>>>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WhisperSegment {
    pub start: f64,
    pub end: f64,
    pub text: String,
}

#[derive(Debug, Clone)]
pub struct WhisperOutput {
    pub text: String,
    pub language: Option<String>,
    pub segments: Vec<WhisperSegment>,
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
    fn load(&self, model_path: PathBuf) -> Result<(), ErrorResponse> {
        let mut model = self.model.lock().map_err(|error| {
            ErrorResponse::new(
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
            ErrorResponse::new(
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

    pub(crate) fn transcribe(
        &self,
        audio_path: PathBuf,
        language: Option<String>,
    ) -> Result<WhisperOutput, ErrorResponse> {
        let model = self.model.lock().map_err(|error| {
            ErrorResponse::new(
                2003,
                "Unable to access the Whisper model.",
                error.to_string(),
                "whisper::transcribe::lock",
                ErrorPriority::Severe,
            )
        })?;

        let model = model.as_ref().ok_or_else(|| {
            ErrorResponse::new(
                2004,
                "Whisper model is not loaded. Please load the model first.",
                "Model state contains None.",
                "whisper::transcribe::model",
                ErrorPriority::High,
            )
        })?;

        let mut request = TranscriptionRequest::new(
            AudioInput::from_file(audio_path),
        )
        .with_timestamp_granularity(TimestampGranularity::Segment);

        if let Some(language) = language {
            request = request.with_language(language);
        }

        let result = model.transcribe(&request).map_err(|error| {
            ErrorResponse::new(
                2005,
                "Failed to transcribe the audio file.",
                error.to_string(),
                "whisper::transcribe::inference",
                ErrorPriority::High,
            )
        })?;

        println!(
            "[WHISPER DEBUG] Full text length: {}",
            result.text.len()
        );

        println!(
            "[WHISPER DEBUG] Raw segments returned: {}",
            result.segments.len()
        );

        println!(
            "[WHISPER DEBUG] Detected language: {:?}",
            result.language
        );

        for (index, segment) in result.segments.iter().take(5).enumerate() {
            println!(
                "[WHISPER DEBUG] Segment {}: start={}, end={}, text={}",
                index,
                segment.start_s,
                segment.end_s,
                segment.text
            );
        }

        let segments: Vec<WhisperSegment> = result
            .segments
            .iter()
            .filter(|segment| {
                segment.start_s.is_finite()
                    && segment.end_s.is_finite()
                    && segment.start_s >= 0.0
                    && segment.end_s > segment.start_s
                    && !segment.text.trim().is_empty()
            })
           .map(|segment| WhisperSegment {
    start: segment.start_s as f64,
    end: segment.end_s as f64,
    text: segment.text.clone(),
})
            .collect();

        println!(
            "[WHISPER DEBUG] Valid segments after filtering: {}",
            segments.len()
        );

        Ok(WhisperOutput {
            text: result.text,
            language: result.language,
            segments,
        })
    }
}

#[tauri::command]
pub async fn load_whisper(
    app: AppHandle,
    state: State<'_, WhisperState>,
) -> Result<(), ErrorResponse> {
    let model_path = app
        .path()
        .resolve(
            "models/audio/whisper-base",
            BaseDirectory::Resource,
        )
        .map_err(|error| {
            ErrorResponse::new(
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
        ErrorResponse::new(
            2007,
            "Whisper model loading was interrupted.",
            error.to_string(),
            "whisper::load::blocking",
            ErrorPriority::High,
        )
    })?
}
