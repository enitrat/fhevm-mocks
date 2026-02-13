import { ClaudeCodeAgent, CodexAgent } from "smithers-orchestrator";
import { buildSystemPrompt } from "./system-prompt.js";
import { REPO_ROOT, CLAUDE_MODEL, CODEX_MODEL } from "./config.js";

const systemPrompt = buildSystemPrompt();

// ── Claude agents ──────────────────────────────────────────────────────────

/** Researcher: explores codebases, writes specs (read + write context files) */
export const researcher = new ClaudeCodeAgent({
  model: CLAUDE_MODEL,
  systemPrompt,
  cwd: REPO_ROOT,
  permissionMode: "acceptEdits",
});

/** Reviewer (Claude): read-only code review with architectural judgment */
export const reviewerClaude = new ClaudeCodeAgent({
  model: CLAUDE_MODEL,
  systemPrompt,
  cwd: REPO_ROOT,
  permissionMode: "default",
});

// ── Codex agents ───────────────────────────────────────────────────────────

/** Implementer: writes code, runs builds (full auto) */
export const implementer = new CodexAgent({
  model: CODEX_MODEL,
  fullAuto: true,
  cwd: REPO_ROOT,
});

/** Reviewer (Codex): read-only code review */
export const reviewerCodex = new CodexAgent({
  model: CODEX_MODEL,
  sandbox: "read-only",
  cwd: REPO_ROOT,
});

/** Refactorer: quality polish pass (full auto) */
export const refactorer = new CodexAgent({
  model: CODEX_MODEL,
  fullAuto: true,
  cwd: REPO_ROOT,
});
