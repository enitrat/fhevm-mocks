import type { HookContext } from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

const MOCK_VERSIONS = {
  hardhat: "3.0.0",
  edr: "0.0.0",
} as const;

type RuntimeFixtureBase = {
  config: unknown;
  userConfig: unknown;
  globalOptions: unknown;
  interruptions: unknown;
  versions: HookContext["versions"];
};

function createRuntimeFixtureBase(): RuntimeFixtureBase {
  return {
    config: {},
    userConfig: {},
    globalOptions: {},
    interruptions: {},
    versions: {
      ...MOCK_VERSIONS,
    },
  };
}

export function createHookContext(): HookContext {
  return {
    ...createRuntimeFixtureBase(),
    hooks: {},
  } as HookContext;
}

export function createHardhatRuntimeEnvironment(): HardhatRuntimeEnvironment {
  return createRuntimeFixtureBase() as HardhatRuntimeEnvironment;
}
