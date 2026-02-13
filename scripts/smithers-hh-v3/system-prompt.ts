import fs from "node:fs";
import path from "node:path";

const PROMPTS_DIR = path.resolve(import.meta.dirname, "prompts");

function readPromptFile(name: string): string {
  const filePath = path.join(PROMPTS_DIR, name);
  return fs.readFileSync(filePath, "utf-8");
}

export function buildSystemPrompt(): string {
  const codebaseContext = readPromptFile("codebase-context.md");
  const v2v3Mapping = readPromptFile("v2-v3-mapping.md");

  return `
# Hardhat v3 Migration — fhevm-mocks

You are working on migrating the @fhevm/hardhat-plugin from Hardhat v2 to v3.
The goal is to create a NEW package (packages/hardhat-plugin-v3) that implements
the same functionality using Hardhat v3's plugin API.

## Codebase Context

${codebaseContext}

## v2 → v3 API Mapping

${v2v3Mapping}

## Workspace Policy

- Write clean, minimal TypeScript — no unnecessary abstractions
- Follow the existing v2 plugin patterns where the v3 API allows it
- Keep file structure consistent with the v2 plugin for easy comparison
- Use ESM imports with .js extensions (v3 requirement)
- All new code must typecheck with strict mode

## CRITICAL: Output Rules

1. **DO NOT delegate to sub-agents or background tasks.** Do all work yourself
   in the main conversation. Do not use the Task tool to spawn agents.
2. **DO NOT respond early.** Wait until ALL your work is fully complete before
   producing any final output. Never say "I'll do X" — do X, then report.
3. **Your FINAL message MUST end with a raw JSON object** matching the schema
   in your task prompt. No markdown fences. No text after the JSON.
   The JSON must be the VERY LAST thing you output.
4. **Never reference "earlier responses"** — your output is captured from a
   single response. All content must be in that one response.
`.trim();
}
