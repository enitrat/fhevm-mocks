import { Task, Parallel } from "smithers-orchestrator";
import { reviewerClaude, reviewerCodex } from "../agents.js";
import { tables } from "../smithers.js";
import { ReviewSchema } from "./Review.schema.js";
import ReviewPrompt from "./Review.mdx";

interface ReviewProps {
  idClaude: string;
  idCodex: string;
  phase: string;
  pass: number;
  filesCreated?: string[];
  filesModified?: string[];
  implementSummary?: string;
  buildPass?: boolean;
  typecheckPass?: boolean;
  testsPass?: boolean;
}

export function Review(props: ReviewProps) {
  const sharedPrompt = (
    <ReviewPrompt
      phase={props.phase}
      pass={props.pass}
      filesCreated={props.filesCreated}
      filesModified={props.filesModified}
      implementSummary={props.implementSummary}
      buildPass={props.buildPass}
      typecheckPass={props.typecheckPass}
      testsPass={props.testsPass}
    />
  );

  return (
    <Parallel>
      <Task
        id={props.idClaude}
        agent={reviewerClaude}
        outputSchema={ReviewSchema}
        output={tables.reviewClaude}
        continueOnFail
      >
        {sharedPrompt}
      </Task>
      <Task
        id={props.idCodex}
        agent={reviewerCodex}
        outputSchema={ReviewSchema}
        output={tables.reviewCodex}
        continueOnFail
      >
        {sharedPrompt}
      </Task>
    </Parallel>
  );
}
