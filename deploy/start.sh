#!/bin/sh
# One container, two processes, one published port.
#
# Hosted platforms give you a single $PORT and a mounted disk. The disk arrives
# owned by root, so this claims it for the app user first and then drops to that
# user for both processes. If the voice ever fails to start, the Next app still
# answers and the pill falls back to the browser voice, which is honest.
set -e

DATA_DIR="${AUTTO_DATA_DIR:-/data}"
PORT="${PORT:-3000}"
export PORT
export AUTTO_DATA_DIR="$DATA_DIR"
export HOME="${HOME:-/tmp/piper-home}"

mkdir -p "$DATA_DIR" "$HOME" /tmp/piper-home
chown -R nextjs:nodejs "$DATA_DIR" "$HOME" /tmp/piper-home 2>/dev/null || true

cd /app

# The sidecar is optional by design, so a crash here is logged and survived.
runuser -u nextjs -- sh -c "cd /app/tts-service && uvicorn server:app --host 127.0.0.1 --port 8001 --workers 1" &
SIDECAR_PID=$!

exec runuser -u nextjs -- sh -c "cd /app && exec node server.js"
