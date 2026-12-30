
mod audio;
mod database;
mod project;
mod pyrust;
mod response;

use database::ProjectState;

use crate::pyrust::{
    ping_python,
    run_python,
    load_diarization_model,
};

use crate::database::task::task::{
    create_task,
    delete_task,
    get_tasks,
    update_task,
};

use crate::database::asr::transcribe::get_data::{
    get_transcript_results,
    get_diarization_segments,
    update_speaker,
    reassign_diarization_speaker,
};
use crate::database::asr::transcribe::update_data::{
    update_transcript_segment
};
use crate::project::project::{
    create_project,
    open_project,
};

use crate::audio::asr::audio_file::{
    get_audio::get_audio_file,
    post_audio::store_audio_file,
    delete_audio::delete_audio_file,
    playback::get_audio_playback_source,
};

use crate::audio::asr::process_audio::{
    diarize_audio::diarize_audio,
    transcribe_audio::transcribe_audio,
    transcribe_data::get_transcription,
};

use crate::audio::asr::whisper::load_whisper;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    println!("NAUTARIUM TAURI RUN FUNCTION STARTED");

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(ProjectState::default())
        .manage(audio::asr::WhisperState::default())
        .manage(pyrust::PythonState::default())
        .invoke_handler(tauri::generate_handler![
            greet,
            create_task,
            get_tasks,
            update_task,
            delete_task,
            create_project,
            open_project,
            load_whisper,
            transcribe_audio,
            run_python,
            load_diarization_model,
            ping_python,
            get_audio_file,
            store_audio_file,
            delete_audio_file,
            get_transcription,
            diarize_audio,
            get_transcript_results,
            get_diarization_segments,
            update_speaker,
            reassign_diarization_speaker,
            get_audio_playback_source,
            update_transcript_segment
        ])
        .run(tauri::generate_context!())
        .expect("error while running Tauri application");
}
