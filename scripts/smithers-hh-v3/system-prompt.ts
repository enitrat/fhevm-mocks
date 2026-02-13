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

## Critical: JSON Output

When asked to produce structured output, you MUST end your response with a
valid JSON object matching the requested schema. Do not wrap it in markdown
code fences. The JSON must be the last thing in your response.
`.trim();
}
