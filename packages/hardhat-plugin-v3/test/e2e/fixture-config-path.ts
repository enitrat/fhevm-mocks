import { fileURLToPath } from "node:url";

const E2E_FIXTURE_CONFIG_RELATIVE_PATH = "./fixture-project/hardhat.config.ts";

/**
 * Resolves the absolute path to the E2E fixture project's Hardhat config.
 */
export function getE2EFixtureConfigPath(): string {
  return fileURLToPath(
    new URL(E2E_FIXTURE_CONFIG_RELATIVE_PATH, import.meta.url),
  );
}
