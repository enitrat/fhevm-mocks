import path from "node:path";

// ── Paths ──────────────────────────────────────────────────────────────────

export const REPO_ROOT = path.resolve(import.meta.dirname, "../..");

// ── Phases ─────────────────────────────────────────────────────────────────

export const phases = [
  { id: "phase-2-core", name: "Core Plugin Migration" },
  { id: "phase-3-tests", name: "Tests & Validation" },
  { id: "phase-4-e2e", name: "E2E Testing" },
  { id: "phase-5-consolidation", name: "Consolidation & Hardening" },
  { id: "phase-6-production", name: "Plugin API Fix & Production Readiness" },
  { id: "phase-7-bug-fixes", name: "Bug Fixes and Consolidation" },
] as const;

export type PhaseId = (typeof phases)[number]["id"];

// ── Workflow settings ──────────────────────────────────────────────────────

export const MAX_PASSES = Number(process.env["MAX_PASSES"] ?? 5);
export const MAX_ITERATIONS_PER_PASS = phases.length * 50;

export const SKIP_PHASES = new Set(
  (process.env["SKIP_PHASES"] ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

// ── Models ─────────────────────────────────────────────────────────────────

export const CLAUDE_MODEL = "claude-opus-4-6";
export const CODEX_MODEL = "gpt-5.3-codex";
