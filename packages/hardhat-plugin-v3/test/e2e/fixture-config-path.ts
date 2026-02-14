import { fileURLToPath } from "node:url";

const E2E_FIXTURE_CONFIG_RELATIVE_PATH = "./fixture-project/hardhat.config.ts";

export function getE2EFixtureConfigPath(): string {
  return fileURLToPath(
    new URL(E2E_FIXTURE_CONFIG_RELATIVE_PATH, import.meta.url),
  );
}
