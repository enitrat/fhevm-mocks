import { HardhatFhevmError } from "../error.js";

export function assertHHFhevm(condition: boolean, message?: string): asserts condition {
  if (!condition) {
    throw new HardhatFhevmError(message ?? "Fhevm assertion failed.");
  }
}
