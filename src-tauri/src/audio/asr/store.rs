
use serde::{Serialize};
use crate::error::{ErrorCode, ErrorPriority};

pub const MAX_AUDIO_SIZE: u64 = 4 * 1024 * 1024 * 1024;

pub fn audio_error(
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

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioFileMetadata {
    pub id: String,
    pub file_name: String,
    pub file_format: Option<String>,
    pub file_size: i64,
}


