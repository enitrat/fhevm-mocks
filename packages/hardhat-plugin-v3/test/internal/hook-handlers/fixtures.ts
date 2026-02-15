import type { HookContext } from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

const MOCK_VERSIONS = {
  hardhat: "3.0.0",
  edr: "0.0.0",
} as const;

type RuntimeFixtureBase = Pick<
  HookContext,
  | "config"
  | "userConfig"
  | "globalOptions"
  | "interruptions"
  | "versions"
  | "artifacts"
  | "solidity"
>;

function createRuntimeFixtureBase(): RuntimeFixtureBase {
  return {
    config: {} as HookContext["config"],
    userConfig: {} as HookContext["userConfig"],
    globalOptions: {} as HookContext["globalOptions"],
    interruptions: {} as HookContext["interruptions"],
    versions: {
      ...MOCK_VERSIONS,
    },
    artifacts: {} as HookContext["artifacts"],
    solidity: {} as HookContext["solidity"],
  };
}

/**
 * Creates a hook context fixture with empty hook/network containers suitable
 * for hook-handler unit tests.
 */
export function createHookContext(): HookContext {
  const hookContext: HookContext = {
    ...createRuntimeFixtureBase(),
    hooks: {} as HookContext["hooks"],
    network: {} as HookContext["network"],
  };

  return hookContext;
}

/**
 * Creates a minimal Hardhat runtime environment fixture for unit tests that
 * instantiate `FhevmEnvironment`.
 */
export function createHardhatRuntimeEnvironment(): HardhatRuntimeEnvironment {
  const hardhatRuntimeEnvironment: HardhatRuntimeEnvironment = {
    ...createRuntimeFixtureBase(),
    hooks: {} as HardhatRuntimeEnvironment["hooks"],
    tasks: {} as HardhatRuntimeEnvironment["tasks"],
    network: {} as HardhatRuntimeEnvironment["network"],
  };

  return hardhatRuntimeEnvironment;
}
