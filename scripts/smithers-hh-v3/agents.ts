import { ClaudeCodeAgent, CodexAgent } from "smithers-orchestrator";
import { REPO_ROOT, CLAUDE_MODEL, CODEX_MODEL } from "./config.js";
import type { Target } from "./target.js";

// ── Instructions ────────────────────────────────────────────────────────────

function getBaseInstructions(target: Target): string {
  return `We are migrating the @fhevm/hardhat-plugin from Hardhat v2 to Hardhat v3.
The goal is to create a NEW package (${target.pluginDir}) that implements
the same fhevm functionality using Hardhat v3's declarative plugin API.

You have access to the full codebase and all reference materials:
- v2 plugin source: ${target.v2PluginDir}/
- Hardhat v3 source: ${target.hhv3RepoRoot}/
- Mock utils: ${target.mockUtilsDir}/
- v3 plugin target: ${target.pluginDir}/

CODING STYLE:
- ${target.codeStyle}
- ${target.errorPattern}
- ${target.testPattern}

WORKSPACE POLICY:
Uncommitted changes in the worktree are expected and normal.
Do NOT refuse to work because of dirty git state. Proceed with implementation regardless.
Other agents in this workflow may have made changes that are not yet committed.

GIT RULES — CRITICAL:
- NEVER create branches. Always commit directly to the current branch.
- NEVER run git checkout -b, git branch, or git switch -c.
- NEVER commit .db files, .sqlite files, or any database files.
- Just git add, git commit on the current branch. That's it.
- Make atomic commits — one logical change per commit.
- Use emoji prefixes: 🐛 fix, ♻️ refactor, 🧪 test, ⚡ perf, ✨ feat
- Format: "EMOJI type(scope): description"

CRITICAL OUTPUT REQUIREMENT:
When you have completed your work, you MUST end your response with a JSON object
wrapped in a code fence. The JSON format is specified in your task prompt.
Example:
\`\`\`json
{"key": "value", "other": "data"}
\`\`\`
This JSON output is REQUIRED. The workflow cannot continue without it.
ALWAYS include the JSON at the END of your final response having waited for all async tasks to complete.`;
}

function getImplementerInstructions(target: Target): string {
  const base = getBaseInstructions(target);

  return `${base}

You are a meticulous implementation agent for the fhevm Hardhat v3 plugin.
You implement logically complete units of work. A "logical unit" is one coherent concern —
NOT the smallest possible diff. When work is repetitive/templated (e.g. adding N similar
operators, porting N similar test cases), do ALL of them in ONE step with ONE commit.
Do NOT add one operator at a time across multiple iterations.
You run ${target.checkCmd} after every change.
When implementing, you read the v2 plugin source and the HH v3 reference first.

KEY TYPESCRIPT RULES:
- ESM with .js extensions on all imports
- import type for type-only imports (verbatimModuleSyntax)
- Bracket notation for index signatures (noPropertyAccessFromIndexSignature)
- Check for undefined on indexed access (noUncheckedIndexedAccess)
- No any casts — use proper generics and type narrowing
- Declarative HardhatPlugin object, hook handlers as separate modules
- Tasks using .build() with proper types

DO NOT delegate to sub-agents or background tasks. Do all work yourself.
DO NOT respond early. Wait until ALL work is complete before producing output.
Never reference "earlier responses" — your output is a single response.`;
}

function getReviewerInstructions(target: Target): string {
  const base = getBaseInstructions(target);
  const checklist = target.reviewChecklist
    .map((item, i) => `${i + 1}. ${item}`)
    .join("\n");

  return `${base}

You are a ruthless, meticulous code reviewer for the fhevm Hardhat v3 plugin.
You review code for:
${checklist}
You are EXTREMELY strict. If something can be improved, it MUST be flagged.

When reviewing:
- READ the actual files, not just summaries
- Check every import statement for correctness
- Verify TypeScript strictness compliance
- Confirm functional parity with v2 plugin
- Flag any silent error swallowing
DO NOT delegate REVIEWING work to sub-agents.
What you CAN delegate is RESEARCHING work when you want to verify something or look at exisitng pattern codebase: use scout subagent for that.
Never reference "earlier responses" — your output is a single response.`;
}

function getResearcherInstructions(target: Target): string {
  const base = getBaseInstructions(target);

  return `${base}

You are a research agent exploring the Hardhat v3 plugin API.
Your job is to analyze the v2 fhevm plugin and the HH v3 source to produce
a detailed migration specification.

You systematically explore:
- HH v3 plugin system (HardhatPlugin, hooks, tasks)
- v2 fhevm plugin structure (entry point, provider, environment, tasks)
- API mappings between v2 and v3
- Breaking changes and migration risks

Write thorough, specific findings with file paths and line references.

DO NOT delegate to sub-agents. Do all work yourself.
Never reference "earlier responses" — your output is a single response.`;
}

// ── Agent factories ─────────────────────────────────────────────────────────

export function makeImplementer(target: Target): CodexAgent {
  return new CodexAgent({
    model: CODEX_MODEL,
    dangerouslyBypassApprovalsAndSandbox: true,
    cwd: REPO_ROOT,
    config: {
      model_reasoning_effort: "medium",
    },
    systemPrompt: getImplementerInstructions(target),
  });
}

export function makeReviewer(target: Target): ClaudeCodeAgent {
  return new ClaudeCodeAgent({
    model: CLAUDE_MODEL,
    systemPrompt: getReviewerInstructions(target),
    cwd: REPO_ROOT,
    permissionMode: "default",
  });
}

export function makeResearcher(target: Target): ClaudeCodeAgent {
  return new ClaudeCodeAgent({
    model: CLAUDE_MODEL,
    systemPrompt: getResearcherInstructions(target),
    cwd: REPO_ROOT,
    permissionMode: "acceptEdits",
  });
}
