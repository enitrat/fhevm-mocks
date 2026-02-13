import { Task } from "smithers-orchestrator";
import { implementer } from "../agents.js";
import { tables } from "../smithers.js";
import { ImplementSchema } from "./Implement.schema.js";
import ImplementPrompt from "./Implement.mdx";

interface ImplementProps {
  id: string;
  phase: string;
  pass: number;
  migrationSpec?: string;
  areasToAddress?: string[];
  previousSummary?: string;
  previousIssues?: string;
  finalReviewFeedback?: string;
  failingTests?: string;
  reviewFixSummary?: string;
}

export function Implement(props: ImplementProps) {
  return (
    <Task
      id={props.id}
      agent={implementer}
      outputSchema={ImplementSchema}
      output={tables.implement}
      timeoutMs={900_000}
      retries={1}
    >
      <ImplementPrompt
        phase={props.phase}
        pass={props.pass}
        migrationSpec={props.migrationSpec}
        areasToAddress={props.areasToAddress}
        previousSummary={props.previousSummary}
        previousIssues={props.previousIssues}
        finalReviewFeedback={props.finalReviewFeedback}
        failingTests={props.failingTests}
        reviewFixSummary={props.reviewFixSummary}
      />
    </Task>
  );
}
