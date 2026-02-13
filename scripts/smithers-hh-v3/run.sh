#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

# ── Preflight ───────────────────────────────────────────────────────────────

for cmd in bun claude codex; do
  if ! command -v "$cmd" &>/dev/null; then
    echo "ERROR: $cmd is required but not found on PATH" >&2
    exit 1
  fi
done

# Unset CLAUDECODE so Claude can be spawned from within Claude Code
unset CLAUDECODE 2>/dev/null || true

# ── Install deps if needed ──────────────────────────────────────────────────

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies..."
  bun install
fi

# ── Run ─────────────────────────────────────────────────────────────────────

PHASE="${1:-}"

if [ -n "$PHASE" ]; then
  echo "Running single phase: $PHASE"
  SKIP_PHASES="" bun run workflow.tsx --phase "$PHASE"
else
  echo "Running all phases (max passes: ${MAX_PASSES:-3})"
  bun run workflow.tsx
fi
