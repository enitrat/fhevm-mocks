import assert from "node:assert/strict";
import { mkdir, stat, utimes } from "node:fs/promises";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";

import { getE2EFixtureConfigPath } from "./fixture-config-path.ts";
import {
  compileE2EFixtureProject,
  createE2EFixtureHardhatRuntimeEnvironment,
  withE2EFixtureNetworkConnection,
} from "./hre-bootstrap.ts";
import { isRecord } from "../../src/internal/type-guards.ts";

function getNodeErrorCode(error: unknown): string | undefined {
  if (isRecord(error) === false) {
    return undefined;
  }

  const errorCode = error["code"];
  return typeof errorCode === "string" ? errorCode : undefined;
}

describe("e2e hre bootstrap", () => {
  it("loads the fixture config into a runtime environment", async () => {
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    assert.equal(
      hardhatRuntimeEnvironment["globalOptions"]["config"],
      getE2EFixtureConfigPath(),
    );
  });

  it("initializes connection.fhevm via the plugin", async () => {
    await withE2EFixtureNetworkConnection(
      async ({ networkConnection }) => {
        const fhevmRuntimeEnvironment = networkConnection["fhevm"];

        assert.equal(fhevmRuntimeEnvironment["isMock"], true);
        assert.equal(
          typeof fhevmRuntimeEnvironment["initializeCLIApi"],
          "function",
        );
      },
    );
  });

  it("recovers from a stale compile lock directory", async () => {
    const fixtureProjectRoot = dirname(getE2EFixtureConfigPath());
    const compileLockDirectoryPath = join(
      fixtureProjectRoot,
      "..",
      ".compile-e2e-lock",
    );
    await mkdir(compileLockDirectoryPath, { recursive: true });

    const staleCompileLockTime = new Date(Date.now() - 61_000);
    await utimes(
      compileLockDirectoryPath,
      staleCompileLockTime,
      staleCompileLockTime,
    );

    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();
    await compileE2EFixtureProject(hardhatRuntimeEnvironment);

    await assert.rejects(
      stat(compileLockDirectoryPath),
      (error: unknown): boolean => getNodeErrorCode(error) === "ENOENT",
    );
  });

  it("reuses the same fixture runtime across network connections", async () => {
    let firstRuntimeEnvironment:
      | Awaited<ReturnType<typeof createE2EFixtureHardhatRuntimeEnvironment>>
      | undefined;

    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment }) => {
        firstRuntimeEnvironment = hardhatRuntimeEnvironment;
      },
    );

    await withE2EFixtureNetworkConnection(
      async ({ hardhatRuntimeEnvironment }) => {
        assert.equal(hardhatRuntimeEnvironment, firstRuntimeEnvironment);
      },
    );
  });
});
