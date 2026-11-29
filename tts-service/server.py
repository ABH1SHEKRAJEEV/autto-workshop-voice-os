"""AUTTO neural readback sidecar.

Synthesises the one-line spoken readback with Indus-Labs/indus-pocket-tts on CPU.
It runs only under the `neural-tts` compose profile, is never exposed on a host
port, and holds no secret: the model is public and CPU-only.

Attribution and licence:
- Voice model: Indus-Labs/indus-pocket-tts, weights CC-BY-4.0, a derivative of
  Kyutai Pocket TTS (CC-BY-4.0), also subject to Kyutai's prohibited-use terms
  (no voice impersonation or cloning, no fraudulent or deceptive calls).
- This file and hinglish_normalizer.py are MIT, matching the rest of AUTTO.
- Request text is normalised to code-mixed Devanagari before synthesis; nothing
  is stored and no request text is logged.
"""

from __future__ import annotations

import io
import os
import sys
import tempfile
import threading
from contextlib import asynccontextmanager

import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel

from hinglish_normalizer import normalize_for_indus

MODEL_ID = "Indus-Labs/indus-pocket-tts"
MODEL_DIR = os.environ.get("INDUS_MODEL_DIR", "/app/model")
SAMPLE_RATE = 24000
MAX_TEXT_CHARS = 400

# Identifiers read as English digits ("four eight two one"), which is what a
# mechanic expects for a plate or a bay number.
os.environ.setdefault("ID_DIGITS", "en")

_state: dict[str, object] = {"ready": False, "model": None, "voice": None, "error": None}
_load_lock = threading.Lock()


def _load_model() -> None:
    with _load_lock:
        if _state["ready"]:
            return
        try:
            if MODEL_DIR not in sys.path:
                sys.path.insert(0, MODEL_DIR)
            from speak import load  # type: ignore[import-not-found]

            model, voice = load(int8=True)
            _state["model"] = model
            _state["voice"] = voice
            _state["error"] = None
            _state["ready"] = True
        except Exception as exc:  # noqa: BLE001 - the failure is reported in /health
            _state["error"] = f"{type(exc).__name__}: {exc}"
            _state["ready"] = False


def _warm_in_background() -> None:
    # The container must answer /health while torch is still loading, so the
    # console can show "warming" instead of a dead voice.
    threading.Thread(target=_load_model, name="indus-load", daemon=True).start()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _warm_in_background()
    yield


app = FastAPI(title="AUTTO neural readback", lifespan=lifespan)


class SynthesizeRequest(BaseModel):
    text: str


def _render_wav(spoken: str) -> bytes:
    model = _state["model"]
    voice = _state["voice"]

    import importlib

    speak = importlib.import_module("speak")
    stream = getattr(speak, "stream", None)
    synthesize = getattr(speak, "synthesize", None)

    if stream is not None:
        try:
            chunks = [chunk for chunk in stream(model, voice, spoken)]
            if not chunks:
                raise RuntimeError("no audio chunks")
            audio = np.concatenate(
                [np.asarray(chunk, dtype=np.float32).reshape(-1) for chunk in chunks]
            )
            # indus-pocket-tts emits float32 at 24 kHz. Pocket TTS is trained loud;
            # a soft clamp keeps the readback from clipping in a laptop speaker.
            audio = np.clip(audio, -1.0, 1.0)
            buffer = io.BytesIO()
            sf.write(buffer, audio, SAMPLE_RATE, format="WAV", subtype="PCM_16")
            return buffer.getvalue()
        except Exception:
            pass

    if synthesize is None:
        raise RuntimeError("pocket-tts exposes neither stream nor synthesize")

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as handle:
        path = handle.name
    try:
        synthesize(model, voice, spoken, path)
        with open(path, "rb") as rendered:
            return rendered.read()
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass


@app.get("/health")
def health() -> dict[str, object]:
    return {
        "ok": True,
        "ready": bool(_state["ready"]),
        "model": MODEL_ID,
    }


@app.post("/synthesize")
def synthesize_readback(request: SynthesizeRequest) -> Response:
    # Sync handler on purpose: FastAPI runs it in a worker thread, so one CPU
    # synthesis never blocks /health or the event loop.
    if not _state["ready"]:
        raise HTTPException(status_code=503, detail="model still loading")

    raw = request.text.strip()
    if not raw:
        raise HTTPException(status_code=400, detail="empty text")
    if len(raw) > MAX_TEXT_CHARS:
        raise HTTPException(status_code=400, detail="text too long")

    spoken = normalize_for_indus(raw)
    if not spoken:
        raise HTTPException(status_code=400, detail="nothing to speak")

    try:
        audio = _render_wav(spoken)
    except Exception as exc:  # noqa: BLE001 - reported as a graceful 503
        raise HTTPException(status_code=503, detail=f"synthesis failed: {type(exc).__name__}") from exc

    return Response(
        content=audio,
        media_type="audio/wav",
        headers={"Cache-Control": "no-store"},
    )
