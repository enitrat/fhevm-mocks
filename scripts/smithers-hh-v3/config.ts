import path from "node:path";

// ── Paths ──────────────────────────────────────────────────────────────────

export const REPO_ROOT = path.resolve(import.meta.dirname, "../..");
export const V2_PLUGIN_SRC = path.join(REPO_ROOT, "packages/hardhat-plugin/src");
export const V3_PLUGIN_ROOT = path.join(REPO_ROOT, "packages/hardhat-plugin-v3");
export const V3_PLUGIN_SRC = path.join(V3_PLUGIN_ROOT, "src");
export const HHV3_REPO_ROOT = "/Users/msaug/zama/hardhat";
export const MOCK_UTILS_SRC = path.join(REPO_ROOT, "packages/mock-utils/src");

export const CONTEXT_OUTPUT_DIR = path.join(REPO_ROOT, "docs/context");

// ── Phases ─────────────────────────────────────────────────────────────────

export interface Phase {
  id: string;
  name: string;
  description: string;
}

export const PHASES: Phase[] = [
  {
    id: "phase-1-research",
    name: "Research & Migration Spec",
    description:
      "Explore Hardhat v3 plugin APIs, analyze v2 plugin structure, and produce a detailed migration specification mapping every v2 API to its v3 equivalent.",
  },
  {
    id: "phase-2-core",
    name: "Core Plugin Migration",
    description:
      "Scaffold the v3 package from the v2 plugin, then migrate: plugin entry point, config/environment/provider hooks, task definitions, type extensions, and error handling.",
  },
  {
    id: "phase-3-tests",
    name: "Tests & Validation",
    description:
      "Migrate existing tests to work with the v3 plugin, write new tests for v3-specific behavior, and ensure full build + typecheck + test pass.",
  },
];

// ── Workflow settings ──────────────────────────────────────────────────────

export const MAX_PASSES = Number(process.env.MAX_PASSES ?? 3);
export const MAX_ITERATIONS_PER_PASS = 20; // ~15 steps per pass, with headroom

const skipRaw = process.env.SKIP_PHASES ?? "";
export const SKIP_PHASES = new Set(
  skipRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

// ── Models ─────────────────────────────────────────────────────────────────

export const CLAUDE_MODEL = "claude-opus-4-6";
export const CODEX_MODEL = "gpt-5.3-codex";
