use std::{
    io::{BufRead, BufReader, BufWriter, Write},
    path::PathBuf,
    process::{Child, ChildStdin, ChildStdout, Command, Stdio},
    sync::Mutex,
};

use serde_json::{json, Value};

struct PythonWorker {
    child: Child,
    stdin: BufWriter<ChildStdin>,
    stdout: BufReader<ChildStdout>,
}

impl PythonWorker {
    fn start() -> Result<Self, String> {
        let project_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));

        let python_executable = project_dir
            .join("python")
            .join(".venv")
            .join("bin")
            .join("python");

        let python_script = project_dir
            .join("python")
            .join("src")
            .join("main.py");

        let mut child = Command::new(python_executable)
            .arg(python_script)
            .env("HF_HUB_OFFLINE", "1")
            .env("TRANSFORMERS_OFFLINE", "1")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::inherit())
            .spawn()
            .map_err(|error| {
                format!("Failed to start Python worker: {error}")
            })?;

        let stdin = child
            .stdin
            .take()
            .ok_or("Failed to open Python stdin.")?;

        let stdout = child
            .stdout
            .take()
            .ok_or("Failed to open Python stdout.")?;

        Ok(Self {
            child,
            stdin: BufWriter::new(stdin),
            stdout: BufReader::new(stdout),
        })
    }

    fn is_running(&mut self) -> Result<bool, String> {
        match self.child.try_wait() {
            Ok(None) => Ok(true),
            Ok(Some(_)) => Ok(false),
            Err(error) => Err(format!(
                "Failed to check Python worker: {error}"
            )),
        }
    }

    fn request(&mut self, request: Value) -> Result<Value, String> {
        let message = serde_json::to_string(&request)
            .map_err(|error| {
                format!("Failed to serialize Python request: {error}")
            })?;

        writeln!(self.stdin, "{message}")
            .map_err(|error| {
                format!("Failed to send request to Python: {error}")
            })?;

        self.stdin.flush()
            .map_err(|error| {
                format!("Failed to flush Python request: {error}")
            })?;

        let mut response = String::new();

        let bytes_read = self.stdout
            .read_line(&mut response)
            .map_err(|error| {
                format!("Failed to read Python response: {error}")
            })?;

        if bytes_read == 0 {
            return Err("Python worker closed its output.".to_string());
        }

        let response: Value = serde_json::from_str(&response)
            .map_err(|error| {
                format!("Invalid Python response: {error}")
            })?;

        if response["success"] != true {
            return Err(
                response["error"]
                    .as_str()
                    .unwrap_or("Python worker returned an unknown error.")
                    .to_string()
            );
        }

        Ok(response)
    }
}

impl Drop for PythonWorker {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[derive(Default)]
pub struct PythonState {
    worker: Mutex<Option<PythonWorker>>,
}

impl PythonState {
    pub fn request(&self, request: Value) -> Result<Value, String> {
        let mut worker_slot = self.worker
            .lock()
            .map_err(|error| {
                format!("Failed to lock Python worker: {error}")
            })?;

        let needs_restart = match worker_slot.as_mut() {
            Some(worker) => !worker.is_running()?,
            None => true,
        };

        if needs_restart {
            *worker_slot = Some(PythonWorker::start()?);
        }

        let worker = worker_slot
            .as_mut()
            .ok_or("Python worker is unavailable.")?;

        worker.request(request)
    }
}

#[tauri::command]
pub fn ping_python(
    state: tauri::State<'_, PythonState>,
) -> Result<String, String> {
    let response = state.request(json!({
        "action": "ping"
    }))?;

    Ok(response["message"]
        .as_str()
        .unwrap_or("")
        .to_string())
}

#[tauri::command]
pub fn run_python(
    state: tauri::State<'_, PythonState>,
    message: String,
) -> Result<String, String> {
    let response = state.request(json!({
        "action": "echo",
        "message": message
    }))?;

    Ok(response["message"]
        .as_str()
        .unwrap_or("")
        .to_string())
}

#[tauri::command]
pub fn load_diarization_model(
    state: tauri::State<'_, PythonState>,
) -> Result<String, String> {
    let response = state.request(json!({
        "action": "load_diarization_model"
    }))?;

    Ok(response["message"]
        .as_str()
        .unwrap_or("Diarization model loaded.")
        .to_string())
}