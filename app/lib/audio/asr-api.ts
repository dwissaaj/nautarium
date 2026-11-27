import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

export const asrApi = {
  async selectAudioFile(): Promise<string | null> {
    const file = await open({
      title: "Select Audio File",
      multiple: false,
      directory: false,
      filters: [
        {
          name: "Audio Files",
          extensions: ["wav", "mp3", "m4a", "flac", "ogg"],
        },
      ],
    });

    if (!file || Array.isArray(file)) {
      return null;
    }

    return file;
  },

  loadModel(): Promise<void> {
    return invoke("load_whisper");
  },

  transcribe(
    audioPath: string,
    language?: string,
  ): Promise<string> {
    return invoke("transcribe_audio", {
      audioPath,
      language,
    });
  },
};