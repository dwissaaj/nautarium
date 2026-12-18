
use serde::Serialize;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SuccessResponse {
    pub code: u32,
    pub describe: String,
    pub description: String,
    pub timestamp: u64,
}

impl SuccessResponse {
    pub fn new(
        code: u32,
        describe: impl Into<String>,
        description: impl Into<String>,
    ) -> Self {
        Self {
            code,
            describe: describe.into(),
            description: description.into(),
            timestamp: SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_secs(),
        }
    }
}
