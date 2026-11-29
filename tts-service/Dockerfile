# AUTTO neural readback sidecar. Optional: only used by the `neural-tts` profile.
# No token, no key, CPU only.
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    ID_DIGITS=en \
    INDUS_MODEL_DIR=/app/model

WORKDIR /app

# git: the pinned pocket-tts commit is installed from git. libsndfile1: soundfile.
RUN apt-get update \
    && apt-get install -y --no-install-recommends git libsndfile1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt ./requirements.txt

# CPU-only torch first, from its own index, so pip never reaches for CUDA wheels.
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r requirements.txt

# Weights are fetched once, at build time, pinned to the revision this app was
# tested against. Public model, so no HF_TOKEN is needed.
ARG INDUS_REVISION=1a2f88c75222100067cd820f9fd0d3248cdcc75e
RUN python -c "from huggingface_hub import snapshot_download; snapshot_download('Indus-Labs/indus-pocket-tts', revision='${INDUS_REVISION}', local_dir='/app/model')"

COPY hinglish_normalizer.py ./hinglish_normalizer.py
COPY server.py ./server.py

EXPOSE 8001

# Single worker: one model in memory, one CPU synthesis at a time.
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001", "--workers", "1"]
