import { z } from "zod";

export const ImplementSchema = z.object({
  filesCreated: z.array(z.string()).describe("New files created"),
  filesModified: z.array(z.string()).describe("Existing files modified"),
  filesDeleted: z.array(z.string()).describe("Files removed"),
  summary: z.string().describe("What was implemented in this step"),
  areasAddressed: z
    .array(z.string())
    .describe("Migration areas addressed (e.g. 'plugin entry', 'provider hooks')"),
  remainingWork: z
    .array(z.string())
    .describe("Known remaining work for this phase"),
});

export type ImplementOutput = z.infer<typeof ImplementSchema>;
