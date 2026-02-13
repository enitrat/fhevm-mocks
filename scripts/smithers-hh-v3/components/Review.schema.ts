import { z } from "zod";

const IssueSchema = z.object({
  severity: z.enum(["critical", "major", "minor", "nit"]),
  file: z.string(),
  line: z.number().nullable(),
  description: z.string(),
  suggestion: z.string().nullable(),
  category: z.enum([
    "v3-api-usage",
    "type-safety",
    "backwards-compat",
    "error-handling",
    "performance",
    "security",
    "code-quality",
    "test-coverage",
    "documentation",
    "architecture",
  ]),
});

export const ReviewSchema = z.object({
  approved: z.boolean().describe("Whether the code is approved"),
  summary: z.string().describe("Overall assessment"),
  issues: z.array(IssueSchema).describe("Issues found"),
  strengths: z.array(z.string()).describe("Things done well"),
});

export type ReviewOutput = z.infer<typeof ReviewSchema>;
