import { z } from "zod";

// ── Context ─────────────────────────────────────────────────────────────────

export const contextSchema = z.object({
  contextFilePath: z
    .string()
    .describe("Path to the context file created"),
  v2PluginFiles: z
    .array(z.string())
    .nullable()
    .describe("List of v2 plugin source files analyzed"),
  hhv3ReferenceFiles: z
    .array(z.string())
    .nullable()
    .describe("List of HH v3 source files analyzed"),
  mockUtilsFiles: z
    .array(z.string())
    .nullable()
    .describe("List of mock-utils files analyzed"),
  summary: z.string().describe("Summary of what was gathered"),
});

// ── Implement ───────────────────────────────────────────────────────────────

export const implementSchema = z.object({
  filesCreated: z
    .array(z.string())
    .nullable()
    .describe("Files that were created"),
  filesModified: z
    .array(z.string())
    .nullable()
    .describe("Files that were modified"),
  commitMessage: z
    .string()
    .describe("Commit message for the implementation"),
  whatWasDone: z
    .string()
    .describe("Description of what was implemented"),
  nextSmallestUnit: z
    .string()
    .describe(
      "Next logical unit of work to implement. A logical unit is the smallest LOGICALLY COMPLETE change, " +
      "not the smallest possible diff. Repetitive boilerplate (adding N similar functions, porting N similar " +
      "test cases) is ONE unit, not N units. Do NOT output 'add one more operator' — output 'add ALL remaining operators'."
    ),
});

// ── Test ────────────────────────────────────────────────────────────────────

export const testSchema = z.object({
  typecheckPassed: z
    .boolean()
    .describe("Whether tsc --noEmit passed"),
  testsPassed: z
    .boolean()
    .describe("Whether tests passed"),
  failingSummary: z
    .string()
    .nullable()
    .describe("Summary of failing tests"),
  testOutput: z
    .string()
    .describe("Full test output"),
});

// ── Review ──────────────────────────────────────────────────────────────────

export const reviewSchema = z.object({
  issues: z
    .array(z.string())
    .nullable()
    .describe("List of issues found"),
  severity: z
    .enum(["critical", "major", "minor", "none"])
    .describe("Severity of issues"),
  feedback: z
    .string()
    .describe("Overall review feedback"),
});

// ── ReviewFix ───────────────────────────────────────────────────────────────

export const reviewFixSchema = z.object({
  fixesMade: z
    .array(z.string())
    .nullable()
    .describe("List of fixes made"),
  commitMessage: z
    .string()
    .describe("Commit message for fixes"),
  summary: z
    .string()
    .describe("Summary of fixes"),
});

// ── ReviewResponse ──────────────────────────────────────────────────────────

export const reviewResponseSchema = z.object({
  fixesAccepted: z
    .boolean()
    .describe("Whether fixes were accepted"),
  remainingIssues: z
    .array(z.string())
    .nullable()
    .describe("Remaining issues if any"),
  feedback: z
    .string()
    .describe("Feedback on the fixes"),
});

// ── Refactor ────────────────────────────────────────────────────────────────

export const refactorSchema = z.object({
  changesDescription: z
    .string()
    .describe("Description of refactoring changes"),
  commitMessage: z
    .string()
    .describe("Commit message for refactoring"),
  filesChanged: z
    .array(z.string())
    .nullable()
    .describe("Files that were changed"),
});

// ── Research (phase-1 only) ─────────────────────────────────────────────────

export const researchSchema = z.object({
  v2PluginFiles: z
    .array(z.string())
    .nullable()
    .describe("List of v2 plugin source files analyzed"),
  hhv3PluginFiles: z
    .array(z.string())
    .nullable()
    .describe("List of HH v3 source files analyzed for plugin API understanding"),
  apiMappings: z
    .array(
      z.object({
        v2Api: z.string().describe("v2 API name/pattern"),
        v3Api: z.string().describe("v3 equivalent API"),
        migrationNotes: z.string().describe("How to migrate"),
        complexity: z.enum(["trivial", "moderate", "complex"]),
      }),
    )
    .nullable()
    .describe("Detailed v2 to v3 API mappings"),
  breakingChanges: z
    .array(
      z.object({
        area: z.string().describe("Area affected"),
        description: z.string(),
        impact: z.enum(["low", "medium", "high"]),
      }),
    )
    .nullable()
    .describe("Breaking changes that affect the fhevm plugin"),
  migrationSpecWritten: z
    .string()
    .describe("Path to the migration spec file written to docs/context/"),
  summary: z.string().describe("High-level summary of findings"),
});

// ── FinalReview ─────────────────────────────────────────────────────────────

export const finalReviewSchema = z.object({
  readyToMoveOn: z
    .boolean()
    .describe("Whether the phase is complete"),
  remainingIssues: z
    .array(z.string())
    .nullable()
    .describe("Remaining issues if any"),
  reasoning: z
    .string()
    .describe("Reasoning for the decision"),
});

// ── PassTracker ─────────────────────────────────────────────────────────────

export const passTrackerSchema = z.object({
  totalIterations: z.number(),
  phasesCompleted: z
    .array(z.string())
    .nullable()
    .describe("Phases that are complete"),
  summary: z.string(),
});

// ── Type exports ────────────────────────────────────────────────────────────

export type ContextOutput = z.infer<typeof contextSchema>;
export type ImplementOutput = z.infer<typeof implementSchema>;
export type TestOutput = z.infer<typeof testSchema>;
export type ReviewOutput = z.infer<typeof reviewSchema>;
export type ReviewFixOutput = z.infer<typeof reviewFixSchema>;
export type ReviewResponseOutput = z.infer<typeof reviewResponseSchema>;
export type RefactorOutput = z.infer<typeof refactorSchema>;
export type ResearchOutput = z.infer<typeof researchSchema>;
export type FinalReviewOutput = z.infer<typeof finalReviewSchema>;
export type PassTrackerOutput = z.infer<typeof passTrackerSchema>;
