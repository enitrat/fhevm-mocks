import { Task } from "smithers-orchestrator";
import { implementer } from "../agents.js";
import { tables } from "../smithers.js";
import { ValidateSchema } from "./Validate.schema.js";
import ValidatePrompt from "./Validate.mdx";

interface ValidateProps {
  id: string;
  phase: string;
  filesCreated?: string[];
  filesModified?: string[];
}

export function Validate(props: ValidateProps) {
  return (
    <Task
      id={props.id}
      agent={implementer}
      outputSchema={ValidateSchema}
      output={tables.validate}
    >
      <ValidatePrompt
        phase={props.phase}
        filesCreated={props.filesCreated}
        filesModified={props.filesModified}
      />
    </Task>
  );
}
