
import json
import sys
from pathlib import Path

import torch
from pyannote.audio import Pipeline


BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_PATH = BASE_DIR / "models" / "audio" / "diarization" / "community-1"

diarization_pipeline = None


def load_diarization_model():
    global diarization_pipeline

    if diarization_pipeline is not None:
        return {
            "success": True,
            "message": "Diarization model is already loaded."
        }

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Diarization model not found: {MODEL_PATH}"
        )

    diarization_pipeline = Pipeline.from_pretrained(
        str(MODEL_PATH)
    )

    if diarization_pipeline is None:
        raise RuntimeError("Failed to load diarization model.")

    diarization_pipeline.to(torch.device("cpu"))

    return {
        "success": True,
        "message": "Diarization model loaded successfully."
    }



    if diarization_pipeline is None:
        raise RuntimeError("Diarization model has not been loaded.")

    import torchaudio

    audio_path = Path(request.get("audio_path", ""))

    if not audio_path.is_file():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    settings = {}

    if request.get("num_speakers") is not None:
        settings["num_speakers"] = int(request["num_speakers"])

    elif request.get("min_speakers") is not None:
        settings["min_speakers"] = int(request["min_speakers"])

        if request.get("max_speakers") is not None:
            settings["max_speakers"] = int(request["max_speakers"])

    waveform, sample_rate = torchaudio.load(str(audio_path))

    print(
        json.dumps({
            "debug": "audio_loaded",
            "path": str(audio_path),
            "sample_rate": sample_rate,
            "channels": waveform.shape[0],
            "samples": waveform.shape[1],
            "duration": waveform.shape[1] / sample_rate,
            "settings": settings,
        }),
        file=sys.stderr,
        flush=True,
    )

    output = diarization_pipeline(
        {
            "waveform": waveform,
            "sample_rate": sample_rate,
        },
        **settings
    )

    segments = []

    for turn, speaker in output.speaker_diarization:
        segments.append({
            "start": float(turn.start),
            "end": float(turn.end),
            "speaker": str(speaker)
        })

    return {
        "success": True,
        "message": "Speaker diarization completed.",
        "segments": segments
    }

def diarize_audio(request):
    import time
    import torchaudio

    if diarization_pipeline is None:
        raise RuntimeError("Diarization model has not been loaded.")

    audio_path = Path(request.get("audio_path", ""))

    if not audio_path.is_file():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    settings = {}

    if request.get("num_speakers") is not None:
        settings["num_speakers"] = int(request["num_speakers"])

    elif request.get("min_speakers") is not None:
        settings["min_speakers"] = int(request["min_speakers"])

        if request.get("max_speakers") is not None:
            settings["max_speakers"] = int(request["max_speakers"])

    waveform, sample_rate = torchaudio.load(str(audio_path))

    waveform = waveform.mean(dim=0, keepdim=True)

    if sample_rate != 16000:
        waveform = torchaudio.functional.resample(
            waveform,
            orig_freq=sample_rate,
            new_freq=16000
        )

    sample_rate = 16000

    print(json.dumps({
        "debug": "audio_prepared",
        "sample_rate": sample_rate,
        "channels": waveform.shape[0],
        "samples": waveform.shape[1],
        "duration": waveform.shape[1] / sample_rate,
        "settings": settings,
    }), file=sys.stderr, flush=True)

    print(
        json.dumps({"debug": "diarization_started"}),
        file=sys.stderr,
        flush=True
    )

    started_at = time.perf_counter()

    try:
        output = diarization_pipeline(
            {
                "waveform": waveform,
                "sample_rate": sample_rate,
            },
            **settings
        )

        elapsed = time.perf_counter() - started_at

        segments = []

        for turn, speaker in output.speaker_diarization:
            segments.append({
                "start": float(turn.start),
                "end": float(turn.end),
                "speaker": str(speaker)
            })

        print(json.dumps({
            "debug": "diarization_completed",
            "elapsed_seconds": round(elapsed, 2),
            "segment_count": len(segments),
            "speakers": sorted(set(
                segment["speaker"] for segment in segments
            )),
        }), file=sys.stderr, flush=True)

        return {
            "success": True,
            "message": "Speaker diarization completed.",
            "segments": segments
        }

    except Exception as error:
        print(json.dumps({
            "debug": "diarization_failed",
            "elapsed_seconds": round(
                time.perf_counter() - started_at, 2
            ),
            "error": str(error),
        }), file=sys.stderr, flush=True)

        raise

def handle_request(request):
    action = request.get("action")

    if action == "ping":
        return {
            "success": True,
            "message": "Python worker is running."
        }

    if action == "echo":
        message = request.get("message", "")

        return {
            "success": True,
            "message": f"Python received: {message}"
        }

    if action == "load_diarization_model":
        return load_diarization_model()

    if action == "diarize_audio":
        return diarize_audio(request)

    raise ValueError(f"Unknown action: {action}")


def main():
    for line in sys.stdin:
        try:
            request = json.loads(line)
            response = handle_request(request)

        except Exception as error:
            response = {
                "success": False,
                "error": str(error)
            }

        print(json.dumps(response), flush=True)


if __name__ == "__main__":
    main()
