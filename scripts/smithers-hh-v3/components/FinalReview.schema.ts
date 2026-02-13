import { z } from "zod";

export const FinalReviewSchema = z.object({
  readyToMoveOn: z
    .boolean()
    .describe("Whether this phase is complete and the workflow can advance"),
  approved: z.boolean().describe("Whether the code quality is acceptable"),
  qualityScore: z.number().min(1).max(10).describe("Overall quality 1-10"),
  summary: z.string().describe("Assessment summary"),
  reasoning: z.string().describe("Detailed reasoning for the decision"),
  remainingIssues: z
    .array(z.string())
    .describe("Issues that still need addressing (empty if readyToMoveOn)"),
  v3ApiCorrectnessScore: z
    .number()
    .min(1)
    .max(10)
    .describe("How correctly v3 APIs are used"),
  functionalParityScore: z
    .number()
    .min(1)
    .max(10)
    .describe("How much v2 functionality is preserved"),
  testCoverageScore: z
    .number()
    .min(1)
    .max(10)
    .describe("Test coverage quality"),
});

export type FinalReviewOutput = z.infer<typeof FinalReviewSchema>;
