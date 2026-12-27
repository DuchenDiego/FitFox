#!/usr/bin/env bash
# Runs the three end-to-end suites against a fake vision model (no API keys, no cost).
# Your real data/ folder and your .env keys are NOT used: each suite gets a fresh temporary
# data folder, and every model variable is overridden for the test server only.
#
#   bash tests/run-e2e.sh            # build, then run all suites
#   SKIP_BUILD=1 bash tests/run-e2e.sh
set -euo pipefail
cd "$(dirname "$0")/.."

PY=${PYTHON:-$(command -v python3 || command -v python)}
PORT=${FITFOX_TEST_PORT:-3100}
export FITFOX_URL="http://127.0.0.1:$PORT"
export NO_PROXY="127.0.0.1,localhost${NO_PROXY:+,$NO_PROXY}" no_proxy="127.0.0.1,localhost${no_proxy:+,$no_proxy}"

[ "${SKIP_BUILD:-}" = 1 ] || npm run build

MOCK_PID=""; APP_PID=""; TMP_DIRS=()
cleanup() {
  [ -n "$APP_PID" ] && kill "$APP_PID" 2>/dev/null || true
  [ -n "$MOCK_PID" ] && kill "$MOCK_PID" 2>/dev/null || true
  for d in "${TMP_DIRS[@]}"; do rm -rf "$d"; done
}
trap cleanup EXIT

if curl -s -o /dev/null --noproxy '*' "$FITFOX_URL"; then
  echo "Port $PORT is already in use (an old test server?). Stop it or set FITFOX_TEST_PORT." >&2; exit 1
fi
node tests/mock-model.mjs > tests/output-mock.log 2>&1 &
MOCK_PID=$!

# start_app <data-dir> <VAR=value>...  (variables override .env for this process only)
start_app() {
  local data=$1; shift
  [ -n "$APP_PID" ] && { kill "$APP_PID" 2>/dev/null || true; wait "$APP_PID" 2>/dev/null || true; }
  env FITFOX_DATA_DIR="$data" \
      OPENAI_API_KEY= OPENAI_MODELS= OPENAI_BASE_URL= MODEL= \
      GEMINI_API_KEY= GEMINI_MODELS= OPENROUTER_API_KEY= OPENROUTER_MODELS= \
      OLLAMA_BASE_URL=http://127.0.0.1:4999/v1 OLLAMA_MODELS= \
      "$@" node node_modules/next/dist/bin/next start -H 127.0.0.1 -p "$PORT" > tests/output-app.log 2>&1 &
  APP_PID=$!
  for _ in $(seq 1 60); do
    curl -fs -o /dev/null --noproxy '*' "$FITFOX_URL/perfil" && return 0
    sleep 1
  done
  echo "App did not start; see tests/output-app.log" >&2; exit 1
}

fresh() { local d; d=$(mktemp -d); TMP_DIRS+=("$d"); mkdir -p "$d/uploads"; echo "$d"; }

MOCKED=(OPENAI_API_KEY=test-key OPENAI_BASE_URL=http://127.0.0.1:4010/v1 OPENAI_MODELS=mock-vision,mock-big
        OLLAMA_BASE_URL=http://127.0.0.1:4011/v1)

echo "== 1/3 App: photo flow, model dropdown, manual entry, targets, history, CSV, language"
D=$(fresh); export FITFOX_DATA_DIR=$D; start_app "$D" "${MOCKED[@]}"
"$PY" tests/e2e_app.py

echo "== 2/3 Kitchen, profiles, medical limits, warnings"
D=$(fresh); export FITFOX_DATA_DIR=$D; start_app "$D" "${MOCKED[@]}"
"$PY" tests/e2e_kitchen.py

echo "== 3/3 Nothing configured + migration from a first-version database"
D=$(fresh); export FITFOX_DATA_DIR=$D; "$PY" tests/make_v1_db.py "$D"; start_app "$D"
"$PY" tests/e2e_none.py

echo "ALL E2E SUITES PASSED. Screenshots: tests/output/"
