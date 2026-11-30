"""AUTTO neural readback sidecar, Piper Hindi edition.

Speaks the one-line readback with a native Hindi Piper voice on CPU. It runs only
under the `neural-tts` compose profile, is never exposed on a host port, and holds
no secret.

Why Piper and not a transformer TTS: the demo needs one short Hindi sentence
spoken correctly, not a voice lab. Piper is VITS exported to onnxruntime, about
63 MB per voice, no PyTorch, under a second on CPU. It replaces Indus Pocket,
which reads any unmapped Latin word with an English accent.

Attribution and licence:
- Voice models: rhasspy/piper-voices, hi_IN pratham and priyamvada (medium).
  Their model cards record the training dataset as CC BY-NC-SA 4.0, so this
  voice is for the hackathon demo and research use, not for commercial resale.
- piper-tts: GPL-3.0, by the OHF Voice project (fork of rhasspy/piper).
- This file and hinglish_normalizer.py are MIT, matching the rest of AUTTO.
  They run in a separate container and talk to the app over HTTP only.
- Request text is normalised to Devanagari before synthesis; nothing is stored
  and no request text is logged.
"""

from __future__ import annotations

import os
import re
import tempfile
import threading
import wave
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from hinglish_normalizer import normalize_for_piper

MAX_TEXT_CHARS = 400
VOICES_DIR = os.environ.get("PIPER_VOICES_DIR", "/app/voices")
VOICE_NAME = os.environ.get("PIPER_VOICE", "priyamvada").strip().lower()
LENGTH_SCALE = float(os.environ.get("PIPER_LENGTH_SCALE", "1.0"))

# hf_hub_download keeps the repo layout under local_dir, so these paths are the
# nested ones, not flattened files.
VOICE_FILES = {
    "priyamvada": "hi/hi_IN/priyamvada/medium/hi_IN-priyamvada-medium.onnx",
    "pratham": "hi/hi_IN/pratham/medium/hi_IN-pratham-medium.onnx",
}

_state: dict[str, object] = {"ready": False, "voice": None, "error": None, "name": VOICE_NAME}
_load_lock = threading.Lock()
# FastAPI runs the sync handler in a thread pool; all threads share one voice.
_synthesis_lock = threading.Lock()


def _load_voice() -> None:
    with _load_lock:
        if _state["ready"]:
            return
        try:
            filename = VOICE_FILES.get(VOICE_NAME, VOICE_FILES["priyamvada"])
            path = os.path.join(VOICES_DIR, filename)
            if not os.path.exists(path):
                raise FileNotFoundError(path)

            from piper import PiperVoice  # type: ignore[import-not-found]

            _state["voice"] = PiperVoice.load(path)
            _state["name"] = VOICE_NAME if VOICE_NAME in VOICE_FILES else "priyamvada"
            _state["error"] = None
            _state["ready"] = True
        except Exception as exc:  # noqa: BLE001 - reported through /health
            _state["error"] = f"{type(exc).__name__}: {exc}"
            _state["ready"] = False


def _warm_in_background() -> None:
    # Answer /health while the voice loads, so the console can say "warming"
    # instead of pretending the voice exists.
    threading.Thread(target=_load_voice, name="piper-load", daemon=True).start()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _warm_in_background()
    yield


app = FastAPI(title="AUTTO neural readback (Piper Hindi)", lifespan=lifespan)


class SynthesizeRequest(BaseModel):
    text: str


def _render_wav(spoken: str) -> bytes:
    voice = _state["voice"]
    from piper.config import SynthesisConfig  # type: ignore[import-not-found]

    config = SynthesisConfig(
        speaker_id=None,
        length_scale=LENGTH_SCALE,
        noise_scale=0.667,
        noise_w_scale=0.8,
        normalize_audio=True,
        volume=1.0,
    )

    with _synthesis_lock, tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as handle:
        path = handle.name
    try:
        # piper writes through a wave.Wave_write handle, not a plain file.
        with wave.open(path, "wb") as wav_file:
            try:
                voice.synthesize_wav(spoken, wav_file, syn_config=config)  # type: ignore[union-attr]
            except TypeError:
                # Older piper versions take no SynthesisConfig.
                voice.synthesize_wav(spoken, wav_file)  # type: ignore[union-attr]
        with open(path, "rb") as rendered:
            audio = rendered.read()
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass

    if not audio or audio[:4] != b"RIFF":
        raise RuntimeError("piper produced no RIFF audio")
    return audio


@app.get("/health")
def health() -> dict[str, object]:
    return {
        "ok": True,
        "ready": bool(_state["ready"]),
        "model": f"piper hi_IN ({_state['name']})",
        # The reason lives here so a failed load is not a permanent silence.
        "error": _state["error"],
    }


@app.post("/synthesize")
def synthesize_readback(request: SynthesizeRequest) -> Response:
    # Sync handler: FastAPI runs it in a worker thread, so one synthesis never
    # blocks /health or the event loop.
    if not _state["ready"]:
        raise HTTPException(status_code=503, detail="voice still loading")

    raw = request.text.strip()
    if not raw:
        raise HTTPException(status_code=400, detail="empty text")
    if len(raw) > MAX_TEXT_CHARS:
        raise HTTPException(status_code=400, detail="text too long")

    spoken = normalize_for_piper(raw)
    if not spoken:
        raise HTTPException(status_code=400, detail="nothing to speak")

    try:
        audio = _render_wav(spoken)
    except Exception as exc:  # noqa: BLE001 - graceful 503, app falls back
        raise HTTPException(
            status_code=503, detail=f"synthesis failed: {type(exc).__name__}"
        ) from exc

    return Response(
        content=audio,
        media_type="audio/wav",
        headers={"Cache-Control": "no-store"},
    )
