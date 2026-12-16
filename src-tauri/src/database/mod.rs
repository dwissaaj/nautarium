pub mod task;
pub mod notes;
pub mod asr;

use duckdb::Connection;
use std::sync::{Arc, Mutex};

pub struct ActiveProject {
    pub connection: Connection,
    pub name: String,
    pub path: String,
}

#[derive(Clone)]
pub struct ProjectState {
    pub active: Arc<Mutex<Option<ActiveProject>>>,
}

impl Default for ProjectState {
    fn default() -> Self {
        Self {
            active: Arc::new(Mutex::new(None)),
        }
    }
}