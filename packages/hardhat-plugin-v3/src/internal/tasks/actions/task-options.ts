import { HardhatFhevmError } from "../../../error.js";

export function requireTaskOption(
  value: string | undefined,
  optionName: string,
): string {
  if (value === undefined) {
    throw new HardhatFhevmError(`Missing required option '--${optionName}'.`);
  }

  return value;
}
