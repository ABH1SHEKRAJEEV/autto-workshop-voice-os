# AUTTO neural readback sidecar (Piper Hindi). Optional: only the `neural-tts` profile.
# No token, no key, no GPU.
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIPER_VOICE=priyamvada \
    PIPER_VOICES_DIR=/app/voices

WORKDIR /app

# espeak-ng data is what turns Devanagari into phonemes for the Hindi voices.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libespeak-ng1 espeak-ng-data \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

# Voices are pinned to the commit that added the Hindi pair. ~63 MB each, so the
# image stays small next to any transformer TTS. No HF token needed.
ARG PIPER_REVISION=1af0d6b01d3dbe698a426f0c3424650ef77fc131
RUN python - <<'PY'
from huggingface_hub import hf_hub_download

REVISION = "1af0d6b01d3dbe698a426f0c3424650ef77fc131"
for voice in ("pratham", "priyamvada"):
    for ext in ("onnx", "onnx.json"):
        name = f"hi_IN-{voice}-medium.{ext}"
        hf_hub_download(
            repo_id="rhasspy/piper-voices",
            filename=f"hi/hi_IN/{voice}/medium/{name}",
            revision=REVISION,
            local_dir="/app/voices",
        )
PY

COPY hinglish_normalizer.py ./hinglish_normalizer.py
COPY test_normalizer.py ./test_normalizer.py
COPY server.py ./server.py

# A Latin letter reaching the Hindi voice is read with English phonemes. Fail
# the image build instead of letting that reach a judge's ear.
RUN python3 test_normalizer.py

# Nothing here needs root: the voice is read from disk and temp audio goes to
# /tmp. Running unprivileged keeps a synthesis bug from owning the container.
RUN useradd --create-home --uid 10002 piper     && chown -R piper:piper /app
USER piper

EXPOSE 8001

CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
