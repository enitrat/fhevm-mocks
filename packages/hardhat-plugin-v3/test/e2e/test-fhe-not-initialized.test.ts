import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  compileE2EFixtureProject,
  createE2EFixtureHardhatRuntimeEnvironment,
} from "./hre-bootstrap.ts";
import { getRequiredFirstSigner } from "./scenario-helpers.ts";

type TestFHENotInitializedContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
};

const NOT_INITIALIZED_ERROR_PATTERN =
  /^(HardhatFhevmError: )?Contract (.+) is not initialized for FHE operations\. Make sure it either inherits from @fhevm\/solidity\/config\/ZamaConfig\.sol:EthereumConfig or explicitly calls FHE\.setCoprocessor\(\) in its constructor\.$/;

describe("e2e TestFHENotInitialized", () => {
  it("fails coprocessor initialization checks for uninitialized contracts", async () => {
    const hardhatRuntimeEnvironment =
      await createE2EFixtureHardhatRuntimeEnvironment();

    await compileE2EFixtureProject(hardhatRuntimeEnvironment);

    const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

    try {
      const alice = await getRequiredFirstSigner(networkConnection);

      const contractFactory = await networkConnection["ethers"].getContractFactory(
        "TestFHENotInitialized",
        alice,
      );
      const contract =
        (await contractFactory.deploy()) as unknown as TestFHENotInitializedContract;
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();

      await assert.rejects(
        hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
          contractAddress,
        ),
        NOT_INITIALIZED_ERROR_PATTERN,
      );

      await assert.rejects(
        hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
          contractAddress,
          "TestFHENotInitialized",
        ),
        NOT_INITIALIZED_ERROR_PATTERN,
      );
    } finally {
      await networkConnection.close();
    }
  });
});
