import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import type { HardhatFhevmRuntimeEnvironment } from "../../../../src/types.ts";
import { createMockFhevmApi } from "../../fhevm-api.ts";

type ConsoleLogCall = readonly unknown[];
type NetworkConnectionType = Awaited<
  ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>
>;

type TaskRuntimeEnvironmentFixture = {
  readonly runtimeEnvironment: HardhatRuntimeEnvironment;
  getConnectCalls(): number;
  getCloseCalls(): number;
};

/**
 * Creates a minimal task runtime environment fixture with optional fhevm API
 * overrides for action-level tests.
 */
export function createTaskRuntimeEnvironment(
  fhevmOverrides: Partial<HardhatFhevmRuntimeEnvironment> = {},
): HardhatRuntimeEnvironment {
  return createTaskRuntimeEnvironmentFixture(fhevmOverrides)["runtimeEnvironment"];
}

export function createTaskRuntimeEnvironmentFixture(
  fhevmOverrides: Partial<HardhatFhevmRuntimeEnvironment> = {},
): TaskRuntimeEnvironmentFixture {
  let connectCalls = 0;
  let closeCalls = 0;
  const fhevm = createMockFhevmApi(fhevmOverrides);
  const networkConnection = {
    fhevm,
    async close() {
      closeCalls += 1;
    },
  } as unknown as NetworkConnectionType;

  return {
    runtimeEnvironment: {
      network: {
        connect: async () => {
          connectCalls += 1;
          return networkConnection;
        },
      },
    } as unknown as HardhatRuntimeEnvironment,
    getConnectCalls() {
      return connectCalls;
    },
    getCloseCalls() {
      return closeCalls;
    },
  };
}

function captureConsoleLog(): {
  readonly calls: readonly ConsoleLogCall[];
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

/**
 * Runs an async action and captures all `console.log` argument lists emitted
 * during that action.
 */
export async function runWithCapturedConsoleLog(
  action: () => Promise<void>,
): Promise<readonly ConsoleLogCall[]> {
  const { calls, restore } = captureConsoleLog();

  try {
    await action();
  } finally {
    restore();
  }

  return calls;
}

/**
 * Returns the first argument from the first captured `console.log` call.
 */
export function getFirstConsoleArgument(
  calls: readonly ConsoleLogCall[],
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
