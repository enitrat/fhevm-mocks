import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getE2EFixtureConfigPath } from "./fixture-config-path.ts";
import { createE2EFixtureHardhatRuntimeEnvironment } from "./hre-bootstrap.ts";

describe("e2e hre bootstrap", () => {
  it("loads the fixture config into a runtime environment", async () => {
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    assert.equal(
      hardhatRuntimeEnvironment["globalOptions"]["config"],
      getE2EFixtureConfigPath(),
    );
  });

  it("initializes hre.fhevm via the plugin", async () => {
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    const fhevmRuntimeEnvironment = hardhatRuntimeEnvironment["fhevm"];

    assert.equal(fhevmRuntimeEnvironment["isMock"], true);
    assert.equal(
      typeof fhevmRuntimeEnvironment["initializeCLIApi"],
      "function",
    );
  });
});
