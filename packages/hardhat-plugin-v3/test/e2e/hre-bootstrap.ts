import { dirname } from "node:path";

import { createHardhatRuntimeEnvironment, importUserConfig } from "hardhat/hre";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { getE2EFixtureConfigPath } from "./fixture-config-path.ts";

/**
 * Builds a runtime environment from the E2E fixture project configuration.
 */
export async function createE2EFixtureHardhatRuntimeEnvironment(): Promise<HardhatRuntimeEnvironment> {
  const fixtureConfigPath = getE2EFixtureConfigPath();
  const fixtureProjectRoot = dirname(fixtureConfigPath);
  const fixtureUserConfig = await importUserConfig(fixtureConfigPath);

  return createHardhatRuntimeEnvironment(
    fixtureUserConfig,
    {
      config: fixtureConfigPath,
    },
    fixtureProjectRoot,
  );
}
