import { Task } from "smithers-orchestrator";
import { researcher } from "../agents.js";
import { tables } from "../smithers.js";
import { ResearchSchema } from "./Research.schema.js";
import ResearchPrompt from "./Research.mdx";

interface ResearchProps {
  id: string;
  phase: string;
  prdContent: string;
  previousFeedback?: string;
}

export function Research(props: ResearchProps) {
  return (
    <Task
      id={props.id}
      agent={researcher}
      outputSchema={ResearchSchema}
      output={tables.research}
      timeoutMs={900_000}
      retries={1}
    >
      <ResearchPrompt
        phase={props.phase}
        prdContent={props.prdContent}
        previousFeedback={props.previousFeedback}
      />
    </Task>
  );
}
