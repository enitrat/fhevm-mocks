import type { HookContext } from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

const MOCK_VERSIONS = {
  hardhat: "3.0.0",
  edr: "0.0.0",
} as const;

export function createHookContext(): HookContext {
  return {
    config: {},
    userConfig: {},
    globalOptions: {},
    interruptions: {},
    versions: {
      ...MOCK_VERSIONS,
    },
    hooks: {},
  } as HookContext;
}

export function createHardhatRuntimeEnvironment(): HardhatRuntimeEnvironment {
  return {
    config: {},
    userConfig: {},
    globalOptions: {},
    interruptions: {},
    versions: {
      ...MOCK_VERSIONS,
    },
  } as HardhatRuntimeEnvironment;
}
