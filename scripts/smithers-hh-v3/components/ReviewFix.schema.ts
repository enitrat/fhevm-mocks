import { z } from "zod";

export const ReviewFixSchema = z.object({
  issuesFixed: z
    .array(
      z.object({
        file: z.string(),
        description: z.string(),
        fix: z.string(),
      }),
    )
    .describe("Issues that were fixed"),
  issuesSkipped: z
    .array(
      z.object({
        file: z.string(),
        description: z.string(),
        reason: z.string(),
      }),
    )
    .describe("Issues intentionally skipped with reasoning"),
  summary: z.string().describe("Summary of fixes applied"),
});

export type ReviewFixOutput = z.infer<typeof ReviewFixSchema>;
