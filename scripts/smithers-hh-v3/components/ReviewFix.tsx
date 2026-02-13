import { Task } from "smithers-orchestrator";
import { implementer } from "../agents.js";
import { tables } from "../smithers.js";
import { ReviewFixSchema } from "./ReviewFix.schema.js";
import ReviewFixPrompt from "./ReviewFix.mdx";
import type { ReviewOutput } from "./Review.schema.js";

interface ReviewFixProps {
  id: string;
  phase: string;
  claudeIssues?: ReviewOutput["issues"];
  codexIssues?: ReviewOutput["issues"];
  claudeSummary?: string;
  codexSummary?: string;
  buildPass?: boolean;
  typecheckPass?: boolean;
  testsPass?: boolean;
  allApproved: boolean;
}

export function ReviewFix(props: ReviewFixProps) {
  const totalIssues =
    (props.claudeIssues?.length ?? 0) + (props.codexIssues?.length ?? 0);

  return (
    <Task
      id={props.id}
      agent={implementer}
      outputSchema={ReviewFixSchema}
      output={tables.reviewFix}
      skipIf={props.allApproved || totalIssues === 0}
    >
      <ReviewFixPrompt
        phase={props.phase}
        claudeIssues={props.claudeIssues}
        codexIssues={props.codexIssues}
        claudeSummary={props.claudeSummary}
        codexSummary={props.codexSummary}
        buildPass={props.buildPass}
        typecheckPass={props.typecheckPass}
        testsPass={props.testsPass}
      />
    </Task>
  );
}
