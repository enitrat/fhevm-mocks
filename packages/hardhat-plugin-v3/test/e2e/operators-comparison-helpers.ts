import assert from "node:assert/strict";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import {
  encryptTwoHandleInputs,
  getRequiredFirstSigner,
  type WaitableTransaction,
} from "./scenario-helpers.ts";

type TestOperatorArithmeticContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  resEbool(): Promise<string>;
  eq_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  ne_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
  ge_euint8_euint8(
    inputA: string,
    inputB: string,
    inputProof: string,
  ): Promise<WaitableTransaction>;
};

/**
 * Runs a comparison-eq E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 == 0` regardless of the cleartext test values.
 */
export async function expectComparisonEqOperatorFlow(
  scenario: {
    readonly firstValue: number;
    readonly secondValue: number;
  },
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestOperatorArithmeticContract
      >("TestOperatorArithmetic", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "TestOperatorArithmetic",
      );

      const encryptedInput = await encryptTwoHandleInputs(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        scenario["firstValue"],
        scenario["secondValue"],
        "Expected first encrypted handle for comparison eq input",
        "Expected second encrypted handle for comparison eq input",
      );

      const transaction = await contract["eq_euint8_euint8"](
        encryptedInput["firstHandle"],
        encryptedInput["secondHandle"],
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const encryptedResult = await contract["resEbool"]();
      assert.equal(BigInt(encryptedResult), 1n);
    },
  );
}

/**
 * Runs a comparison-ne E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 != 0` regardless of the cleartext test values.
 */
export async function expectComparisonNeOperatorFlow(
  scenario: {
    readonly firstValue: number;
    readonly secondValue: number;
  },
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestOperatorArithmeticContract
      >("TestOperatorArithmetic", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "TestOperatorArithmetic",
      );

      const encryptedInput = await encryptTwoHandleInputs(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        scenario["firstValue"],
        scenario["secondValue"],
        "Expected first encrypted handle for comparison ne input",
        "Expected second encrypted handle for comparison ne input",
      );

      const transaction = await contract["ne_euint8_euint8"](
        encryptedInput["firstHandle"],
        encryptedInput["secondHandle"],
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const encryptedResult = await contract["resEbool"]();
      assert.equal(BigInt(encryptedResult), 0n);
    },
  );
}

/**
 * Runs a comparison-ge E2E scenario against the fixture contract.
 *
 * The HHv3 mock plugin currently returns `ZeroHash` for every encrypted handle,
 * so the fixture compares `0 >= 0` regardless of the cleartext test values.
 */
export async function expectComparisonGeOperatorFlow(
  scenario: {
    readonly firstValue: number;
    readonly secondValue: number;
  },
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const alice = await getRequiredFirstSigner(networkConnection);
      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        TestOperatorArithmeticContract
      >("TestOperatorArithmetic", alice);
      const contract = await contractFactory.deploy();
      await contract.waitForDeployment();

      const contractAddress = await contract.getAddress();
      await hardhatRuntimeEnvironment["fhevm"].assertCoprocessorInitialized(
        contractAddress,
        "TestOperatorArithmetic",
      );

      const encryptedInput = await encryptTwoHandleInputs(
        hardhatRuntimeEnvironment,
        contractAddress,
        alice.address,
        "add8",
        scenario["firstValue"],
        scenario["secondValue"],
        "Expected first encrypted handle for comparison ge input",
        "Expected second encrypted handle for comparison ge input",
      );

      const transaction = await contract["ge_euint8_euint8"](
        encryptedInput["firstHandle"],
        encryptedInput["secondHandle"],
        encryptedInput["inputProof"],
      );
      await transaction.wait();

      const encryptedResult = await contract["resEbool"]();
      assert.equal(BigInt(encryptedResult), 1n);
    },
  );
}
