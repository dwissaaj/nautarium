use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ErrorPriority {
    Low,
    Medium,
    High,
    Severe,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ErrorResponse {
    pub code: u32,
    pub describe: String,
    pub error_log: String,
    pub location: String,
    pub priority: ErrorPriority,
    pub timestamp: u64,
}

impl ErrorResponse {
    pub fn new(
        code: u32,
        describe: impl Into<String>,
        error_log: impl Into<String>,
        location: impl Into<String>,
        priority: ErrorPriority,
    ) -> Self {
        Self {
            code,
            describe: describe.into(),
            error_log: error_log.into(),
            location: location.into(),
            priority,
            timestamp: SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs(),
        }
    }
}