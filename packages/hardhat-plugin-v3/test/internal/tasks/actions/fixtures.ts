import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import type { HardhatFhevmRuntimeEnvironment } from "../../../../src/types.js";
import { createMockFhevmApi } from "../../fhevm-api.ts";

export function createTaskRuntimeEnvironment(
  fhevmOverrides: Partial<HardhatFhevmRuntimeEnvironment> = {},
): HardhatRuntimeEnvironment {
  return {
    fhevm: createMockFhevmApi(fhevmOverrides),
  } as unknown as HardhatRuntimeEnvironment;
}

export function captureConsoleLog(): {
  readonly calls: readonly (readonly unknown[])[];
  readonly restore: () => void;
} {
  const calls: unknown[][] = [];
  const originalLog = console.log;
  console.log = (...args: unknown[]) => {
    calls.push(args);
  };

  return {
    calls,
    restore() {
      console.log = originalLog;
    },
  };
}

export function getFirstConsoleArgument(
  calls: readonly (readonly unknown[])[],
): unknown {
  const firstCall = calls[0];
  if (firstCall === undefined) {
    throw new Error("Expected at least one console.log call");
  }

  const firstArgument = firstCall[0];
  if (firstArgument === undefined) {
    throw new Error("Expected at least one argument in console.log call");
  }

  return firstArgument;
}
