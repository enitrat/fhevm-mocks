import { z } from "zod";

export const ResearchSchema = z.object({
  v2PluginFiles: z
    .array(z.string())
    .describe("List of v2 plugin source files analyzed"),
  hhv3PluginFiles: z
    .array(z.string())
    .describe("List of HHv3 source files analyzed for plugin API understanding"),
  apiMappings: z
    .array(
      z.object({
        v2Api: z.string().describe("v2 API name/pattern"),
        v3Api: z.string().describe("v3 equivalent API"),
        migrationNotes: z.string().describe("How to migrate"),
        complexity: z.enum(["trivial", "moderate", "complex"]),
      }),
    )
    .describe("Detailed v2→v3 API mappings"),
  breakingChanges: z
    .array(
      z.object({
        area: z.string().describe("Area affected (config, provider, tasks, etc.)"),
        description: z.string(),
        impact: z.enum(["low", "medium", "high"]),
      }),
    )
    .describe("Breaking changes that affect the fhevm plugin"),
  migrationSpecWritten: z
    .string()
    .describe("Path to the migration spec file written to docs/context/"),
  summary: z.string().describe("High-level summary of findings"),
});

export type ResearchOutput = z.infer<typeof ResearchSchema>;
