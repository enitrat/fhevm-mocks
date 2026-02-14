import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType, type FhevmTypeEuint } from "@fhevm/mock-utils";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { withE2EFixtureNetworkConnection } from "./hre-bootstrap.ts";
import { setupMockInfrastructure } from "./mock-fhevm-infrastructure.ts";
import {
  deployInitializedE2EContract,
  type WaitableTransaction,
  waitForWaitableTransaction,
} from "./scenario-helpers.ts";

const MAX_UINT8 = 0xffn;
const MAX_UINT16 = 0xffffn;
const MAX_UINT32 = 0xffffffffn;
const MAX_UINT64 = 0xffffffffffffffffn;
const MAX_UINT128 = 0xffffffffffffffffffffffffffffffffn;
const MAX_UINT256 =
  0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffn;

type RandContract = {
  waitForDeployment(): Promise<unknown>;
  getAddress(): Promise<string>;
  valueb(): Promise<string>;
  value8(): Promise<string>;
  value16(): Promise<string>;
  value32(): Promise<string>;
  value64(): Promise<string>;
  value64Bounded(): Promise<string>;
  value128(): Promise<string>;
  value256(): Promise<string>;
  generateBool(): Promise<WaitableTransaction>;
  generate8(): Promise<WaitableTransaction>;
  generate8UpperBound(upperBound: number): Promise<WaitableTransaction>;
  generate16(): Promise<WaitableTransaction>;
  generate16UpperBound(upperBound: number): Promise<WaitableTransaction>;
  generate32(): Promise<WaitableTransaction>;
  generate32UpperBound(upperBound: number): Promise<WaitableTransaction>;
  generate64(): Promise<WaitableTransaction>;
  generate64UpperBound(upperBound: number): Promise<WaitableTransaction>;
  generate64Reverting(): Promise<WaitableTransaction>;
  failingCall(): Promise<WaitableTransaction>;
  generate128(): Promise<WaitableTransaction>;
  generate128UpperBound(upperBound: bigint): Promise<WaitableTransaction>;
  generate256(): Promise<WaitableTransaction>;
  generate256UpperBound(upperBound: bigint): Promise<WaitableTransaction>;
};

type RandFixtureContext = {
  readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
  readonly randContract: RandContract;
};

type RandEuintScenario = {
  readonly testName: string;
  readonly iterations: number;
  readonly fhevmType: FhevmTypeEuint;
  readonly invokeGenerate: (randContract: RandContract) => Promise<WaitableTransaction>;
  readonly readEncryptedHandle: (randContract: RandContract) => Promise<string>;
  readonly maxInclusive?: bigint;
  readonly maxExclusive?: bigint;
  readonly requiresValueAbove?: bigint;
};

async function withDeployedRandContract(
  run: (params: RandFixtureContext) => Promise<void>,
): Promise<void> {
  await withE2EFixtureNetworkConnection(
    async ({ hardhatRuntimeEnvironment, networkConnection }) => {
      const { alice } = await setupMockInfrastructure(networkConnection);

      const contractFactory = await networkConnection["ethers"].getContractFactory<
        [],
        RandContract
      >("Rand", alice);
      const { contract } = await deployInitializedE2EContract(
        hardhatRuntimeEnvironment,
        contractFactory,
        "Rand",
      );

      await run({
        hardhatRuntimeEnvironment,
        randContract: contract,
      });
    },
  );
}

async function collectDecryptedEuintValues(
  params: {
    readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
    readonly randContract: RandContract;
    readonly iterations: number;
    readonly fhevmType: FhevmTypeEuint;
    readonly invokeGenerate: (randContract: RandContract) => Promise<WaitableTransaction>;
    readonly readEncryptedHandle: (randContract: RandContract) => Promise<string>;
  },
): Promise<readonly bigint[]> {
  const values: bigint[] = [];

  for (let index = 0; index < params["iterations"]; index += 1) {
    await waitForWaitableTransaction(params["invokeGenerate"](params["randContract"]));
    const handle = await params["readEncryptedHandle"](params["randContract"]);
    const value = await params["hardhatRuntimeEnvironment"]["fhevm"].publicDecryptEuint(
      params["fhevmType"],
      handle,
    );
    values.push(value);
  }

  return values;
}

async function collectDecryptedEboolValues(
  params: {
    readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
    readonly randContract: RandContract;
    readonly iterations: number;
  },
): Promise<readonly boolean[]> {
  const values: boolean[] = [];

  for (let index = 0; index < params["iterations"]; index += 1) {
    await waitForWaitableTransaction(params["randContract"].generateBool());
    const handle = await params["randContract"].valueb();
    const value = await params["hardhatRuntimeEnvironment"]["fhevm"].publicDecryptEbool(
      handle,
    );
    values.push(value);
  }

  return values;
}

function assertAtLeastTwoDistinctValues<ValueType>(
  values: readonly ValueType[],
  label: string,
): void {
  const uniqueValues = new Set(values);
  assert.equal(
    uniqueValues.size >= 2,
    true,
    `Expected at least two distinct values for ${label}`,
  );
}

const RAND_EUINT_SCENARIOS: readonly RandEuintScenario[] = [
  {
    testName: "generates decryptable random euint8 values",
    iterations: 5,
    fhevmType: FhevmType.euint8,
    invokeGenerate: async (randContract) => randContract.generate8(),
    readEncryptedHandle: async (randContract) => randContract.value8(),
    maxInclusive: MAX_UINT8,
  },
  {
    testName: "generates decryptable bounded random euint8 values",
    iterations: 5,
    fhevmType: FhevmType.euint8,
    invokeGenerate: async (randContract) => randContract.generate8UpperBound(128),
    readEncryptedHandle: async (randContract) => randContract.value8(),
    maxExclusive: 128n,
  },
  {
    testName: "generates decryptable random euint16 values",
    iterations: 5,
    fhevmType: FhevmType.euint16,
    invokeGenerate: async (randContract) => randContract.generate16(),
    readEncryptedHandle: async (randContract) => randContract.value16(),
    maxInclusive: MAX_UINT16,
    requiresValueAbove: MAX_UINT8,
  },
  {
    testName: "generates decryptable bounded random euint16 values",
    iterations: 5,
    fhevmType: FhevmType.euint16,
    invokeGenerate: async (randContract) => randContract.generate16UpperBound(8192),
    readEncryptedHandle: async (randContract) => randContract.value16(),
    maxExclusive: 8192n,
  },
  {
    testName: "generates decryptable random euint32 values",
    iterations: 5,
    fhevmType: FhevmType.euint32,
    invokeGenerate: async (randContract) => randContract.generate32(),
    readEncryptedHandle: async (randContract) => randContract.value32(),
    maxInclusive: MAX_UINT32,
    requiresValueAbove: MAX_UINT16,
  },
  {
    testName: "generates decryptable bounded random euint32 values",
    iterations: 5,
    fhevmType: FhevmType.euint32,
    invokeGenerate: async (randContract) => randContract.generate32UpperBound(262144),
    readEncryptedHandle: async (randContract) => randContract.value32(),
    maxExclusive: 262144n,
  },
  {
    testName: "generates decryptable random euint64 values",
    iterations: 5,
    fhevmType: FhevmType.euint64,
    invokeGenerate: async (randContract) => randContract.generate64(),
    readEncryptedHandle: async (randContract) => randContract.value64(),
    maxInclusive: MAX_UINT64,
    requiresValueAbove: MAX_UINT32,
  },
  {
    testName: "generates decryptable bounded random euint64 values",
    iterations: 5,
    fhevmType: FhevmType.euint64,
    invokeGenerate: async (randContract) => randContract.generate64UpperBound(262144),
    readEncryptedHandle: async (randContract) => randContract.value64(),
    maxExclusive: 262144n,
  },
  {
    testName: "generates decryptable random euint64 values after reverting sub-call",
    iterations: 5,
    fhevmType: FhevmType.euint64,
    invokeGenerate: async (randContract) => randContract.generate64Reverting(),
    readEncryptedHandle: async (randContract) => randContract.value64Bounded(),
    maxExclusive: 1024n,
  },
  {
    testName: "generates decryptable random euint128 values",
    iterations: 5,
    fhevmType: FhevmType.euint128,
    invokeGenerate: async (randContract) => randContract.generate128(),
    readEncryptedHandle: async (randContract) => randContract.value128(),
    maxInclusive: MAX_UINT128,
    requiresValueAbove: MAX_UINT64,
  },
  {
    testName: "generates decryptable bounded random euint128 values",
    iterations: 5,
    fhevmType: FhevmType.euint128,
    invokeGenerate: async (randContract) => randContract.generate128UpperBound(2n ** 100n),
    readEncryptedHandle: async (randContract) => randContract.value128(),
    maxExclusive: 2n ** 100n,
  },
  {
    testName: "generates decryptable random euint256 values",
    iterations: 5,
    fhevmType: FhevmType.euint256,
    invokeGenerate: async (randContract) => randContract.generate256(),
    readEncryptedHandle: async (randContract) => randContract.value256(),
    maxInclusive: MAX_UINT256,
    requiresValueAbove: MAX_UINT128,
  },
  {
    testName: "generates decryptable bounded random euint256 values",
    iterations: 5,
    fhevmType: FhevmType.euint256,
    invokeGenerate: async (randContract) => randContract.generate256UpperBound(2n ** 200n),
    readEncryptedHandle: async (randContract) => randContract.value256(),
    maxExclusive: 2n ** 200n,
  },
];

describe("e2e Rand", () => {
  it("generates decryptable random ebool values", async () => {
    await withDeployedRandContract(
      async ({ hardhatRuntimeEnvironment, randContract }) => {
        const values = await collectDecryptedEboolValues({
          hardhatRuntimeEnvironment,
          randContract,
          iterations: 15,
        });

        assertAtLeastTwoDistinctValues(values, "ebool randomness");
      },
    );
  });

  for (const scenario of RAND_EUINT_SCENARIOS) {
    it(scenario["testName"], async () => {
      await withDeployedRandContract(
        async ({ hardhatRuntimeEnvironment, randContract }) => {
          const values = await collectDecryptedEuintValues({
            hardhatRuntimeEnvironment,
            randContract,
            iterations: scenario["iterations"],
            fhevmType: scenario["fhevmType"],
            invokeGenerate: scenario["invokeGenerate"],
            readEncryptedHandle: scenario["readEncryptedHandle"],
          });

          const maxInclusive = scenario["maxInclusive"];
          if (maxInclusive !== undefined) {
            for (const value of values) {
              assert.equal(value <= maxInclusive, true);
            }
          }

          const maxExclusive = scenario["maxExclusive"];
          if (maxExclusive !== undefined) {
            for (const value of values) {
              assert.equal(value < maxExclusive, true);
            }
          }

          const requiresValueAbove = scenario["requiresValueAbove"];
          if (requiresValueAbove !== undefined) {
            const hasValueAboveRange = values.some(
              (value) => value > requiresValueAbove,
            );
            assert.equal(hasValueAboveRange, true);
          }

          assertAtLeastTwoDistinctValues(values, scenario["testName"]);
        },
      );
    });
  }

  it("reverts when failingCall is invoked directly and keeps subsequent rand generation healthy", async () => {
    await withDeployedRandContract(
      async ({ hardhatRuntimeEnvironment, randContract }) => {
        await assert.rejects(
          async () => {
            await waitForWaitableTransaction(randContract.failingCall());
          },
          /revert|reverted|execution reverted/i,
        );

        await waitForWaitableTransaction(randContract.generate64UpperBound(1024));
        const encryptedHandle = await randContract.value64();
        const decryptedValue = await hardhatRuntimeEnvironment["fhevm"][
          "publicDecryptEuint"
        ](FhevmType.euint64, encryptedHandle);

        assert.equal(decryptedValue < 1024n, true);
      },
    );
  });

  it.skip(
    "keeps snapshot/revert randomness case skipped because coprocessor block tracking breaks across reverted blocks",
    () => {},
  );
});
