import { z } from "zod";

export const ValidateSchema = z.object({
  buildPass: z.boolean().describe("Whether tsc build succeeded"),
  buildOutput: z.string().describe("Build stdout/stderr (truncated if long)"),
  typecheckPass: z.boolean().describe("Whether tsc --noEmit passed"),
  typecheckOutput: z.string().describe("Typecheck stdout/stderr"),
  testsPass: z.boolean().describe("Whether tests passed (if applicable)"),
  testOutput: z.string().describe("Test stdout/stderr (empty if no tests yet)"),
  valid: z.boolean().describe("Overall: all checks passed"),
});

export type ValidateOutput = z.infer<typeof ValidateSchema>;
