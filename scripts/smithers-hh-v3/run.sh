#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Usage:
#   ./run.sh                                    # run all phases (outer loop)
#   ./run.sh phase-1-research                   # run single phase (debug mode)
#   SKIP_PHASES="phase-2-core" ./run.sh         # skip specific phases
#   MAX_PASSES=3 ./run.sh                       # limit passes

# ── Preflight ───────────────────────────────────────────────────────────────

for cmd in bun claude codex jj; do
  if ! command -v "$cmd" &>/dev/null; then
    echo "ERROR: $cmd is required but not found on PATH" >&2
    echo "  Install jj: brew install jj" >&2
    exit 1
  fi
done

# Verify jj is initialized (needed for smithers revert)
if ! jj log --limit 1 -R "$REPO_ROOT" &>/dev/null; then
  echo "ERROR: jj not initialized. Run: jj git init --colocate (in repo root)" >&2
  exit 1
fi

# Allow Claude CLI to spawn even when run from inside a Claude Code session
unset CLAUDECODE 2>/dev/null || true

export REPO_ROOT

cd "$SCRIPT_DIR"

# ── Install deps if needed ──────────────────────────────────────────────────

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  bun install
fi

# ── Run ─────────────────────────────────────────────────────────────────────

if [ $# -ge 1 ]; then
  # Single-phase mode: skip all other phases
  PHASE="$1"
  ALL_PHASES="phase-1-research,phase-2-core,phase-3-tests,phase-4-e2e,phase-5-consolidation,phase-6-production,phase-7-bug-fixes"
  OTHER_PHASES=$(echo "$ALL_PHASES" | tr ',' '\n' | grep -v "^${PHASE}$" | paste -sd ',' -)
  echo "=== Single-phase mode: ${PHASE} ==="
  echo "=== Skipping: ${OTHER_PHASES} ==="
  SKIP_PHASES="${OTHER_PHASES}" exec bunx smithers run workflow.tsx "${@:2}"
else
  # All-phases mode
  echo "=== All-phases mode (max ${MAX_PASSES:-5} passes) ==="
  [ -n "${SKIP_PHASES:-}" ] && echo "=== Skipping: ${SKIP_PHASES} ==="
  exec bunx smithers run workflow.tsx "$@"
fi
