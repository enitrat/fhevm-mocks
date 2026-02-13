import { Task } from "smithers-orchestrator";
import { reviewerClaude } from "../agents.js";
import { tables } from "../smithers.js";
import { FinalReviewSchema } from "./FinalReview.schema.js";
import FinalReviewPrompt from "./FinalReview.mdx";

interface FinalReviewProps {
  id: string;
  phase: string;
  pass: number;
  maxPasses: number;
  implementSummary?: string;
  buildPass?: boolean;
  typecheckPass?: boolean;
  testsPass?: boolean;
  claudeApproved?: boolean;
  codexApproved?: boolean;
  claudeSummary?: string;
  codexSummary?: string;
  reviewFixSummary?: string;
}

export function FinalReview(props: FinalReviewProps) {
  return (
    <Task
      id={props.id}
      agent={reviewerClaude}
      outputSchema={FinalReviewSchema}
      output={tables.finalReview}
      timeoutMs={600_000}
    >
      <FinalReviewPrompt
        phase={props.phase}
        pass={props.pass}
        maxPasses={props.maxPasses}
        implementSummary={props.implementSummary}
        buildPass={props.buildPass}
        typecheckPass={props.typecheckPass}
        testsPass={props.testsPass}
        claudeApproved={props.claudeApproved}
        codexApproved={props.codexApproved}
        claudeSummary={props.claudeSummary}
        codexSummary={props.codexSummary}
        reviewFixSummary={props.reviewFixSummary}
      />
    </Task>
  );
}
