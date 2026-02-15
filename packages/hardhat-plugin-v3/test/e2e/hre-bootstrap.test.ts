import assert from "node:assert/strict";
import { mkdir, stat, utimes } from "node:fs/promises";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";

import aclArtifactJson from "@fhevm/host-contracts/artifacts/contracts/ACL.sol/ACL.json" with { type: "json" };
import fhevmExecutorArtifactJson from "@fhevm/host-contracts/artifacts/contracts/FHEVMExecutor.sol/FHEVMExecutor.json" with { type: "json" };

import constants from "../../src/internal/constants.ts";
import { getActiveMockCoprocessor } from "../../src/testing.ts";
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

type ContractArtifact = {
  readonly abi: readonly unknown[];
  readonly deployedBytecode: string;
};

function assertIsContractArtifact(
  value: unknown,
  label: string,
): asserts value is ContractArtifact {
  if (isRecord(value) === false) {
    throw new Error(`Expected ${label} artifact object`);
  }

  const abi = value["abi"];
  const deployedBytecode = value["deployedBytecode"];

  if (Array.isArray(abi) === false) {
    throw new Error(`Expected ${label} artifact ABI array`);
  }
  if (typeof deployedBytecode !== "string") {
    throw new Error(`Expected ${label} deployed bytecode string`);
  }
}

async function queryRequiredDeployedBytecode(
  provider: {
    request(args: {
      readonly method: string;
      readonly params?: readonly unknown[];
    }): Promise<unknown>;
  },
  contractAddress: string,
): Promise<string> {
  const deployedBytecode = await provider.request({
    method: "eth_getCode",
    params: [contractAddress, "latest"],
  });

  if (typeof deployedBytecode !== "string") {
    throw new Error(`Expected bytecode string at ${contractAddress}`);
  }

  return deployedBytecode.toLowerCase();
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
        assertIsContractArtifact(fhevmExecutorArtifactJson, "FHEVMExecutor");
        assertIsContractArtifact(aclArtifactJson, "ACL");

        const fhevmRuntimeEnvironment = networkConnection["fhevm"];
        const activeMockCoprocessor = getActiveMockCoprocessor();
        const expectedExecutorAddress =
          constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.CoprocessorAddress;
        const expectedAclAddress =
          constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.ACLAddress;
        const deployedExecutorBytecode = await queryRequiredDeployedBytecode(
          networkConnection["provider"],
          expectedExecutorAddress,
        );
        const deployedAclBytecode = await queryRequiredDeployedBytecode(
          networkConnection["provider"],
          expectedAclAddress,
        );

        assert.equal(fhevmRuntimeEnvironment["isMock"], true);
        assert.notEqual(activeMockCoprocessor, undefined);
        assert.equal(
          deployedExecutorBytecode,
          fhevmExecutorArtifactJson["deployedBytecode"].toLowerCase(),
        );
        assert.equal(
          deployedAclBytecode,
          aclArtifactJson["deployedBytecode"].toLowerCase(),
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
