import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { MinimalProvider, MockCoprocessor } from "@fhevm/mock-utils";

import { HardhatFhevmError } from "../../src/error.ts";
import constants from "../../src/internal/constants.ts";
import { ensureMockInfrastructure } from "../../src/internal/mock-infrastructure.ts";

type Dependencies = NonNullable<Parameters<typeof ensureMockInfrastructure>[1]>;

type FixtureState = {
  metadataCallCount: number;
  setCodeCalls: Array<{
    readonly address: string;
    readonly deployedBytecode: string;
  }>;
  setOwnableStorageCalls: Array<{
    readonly address: string;
    readonly ownerAddress: string;
  }>;
  setInitializableStorageCalls: Array<{
    readonly address: string;
    readonly initialized: bigint;
    readonly initializing: boolean;
  }>;
  initializeFromEmptyProxyCalls: Array<{
    readonly inputVerificationAddress: string;
    readonly gatewayChainId: number;
    readonly signers: readonly string[];
    readonly threshold: number;
  }>;
  createMockCoprocessorCalls: Array<{
    readonly coprocessorContractAddress: string;
    readonly inputVerifierContractAddress: string;
    readonly coprocessorSignerAddress: string;
  }>;
  dbInitCalls: number[];
  activeMockCoprocessorSets: Array<MockCoprocessor | undefined>;
};

type FixtureOptions = {
  readonly hardhatMetadata?: unknown;
  readonly throwOnMetadata?: Error;
  readonly initialBytecodeByAddress?: Readonly<Record<string, string>>;
  readonly inputVerifierThreshold?: bigint;
  readonly inputVerifierSigners?: readonly string[];
  readonly aclAddressFromExecutor?: string;
};

function createMockCoprocessor(): MockCoprocessor {
  return {
    async computeCoprocessorSignatures() {
      return [];
    },
    async insertHandleBytes32() {},
    async queryHandlesBytes32AsHex() {
      return [];
    },
  } as unknown as MockCoprocessor;
}

function createDependenciesFixture(
  options: FixtureOptions = {},
): {
  readonly provider: MinimalProvider;
  readonly dependencies: Dependencies;
  readonly state: FixtureState;
} {
  const provider: MinimalProvider = {
    async send() {
      return undefined;
    },
  };
  const signerAddress = "0x0000000000000000000000000000000000000001";
  const inputVerifierAddress = "0x00000000000000000000000000000000000000aa";
  const hcuLimitAddress = "0x00000000000000000000000000000000000000bb";
  const bytecodeByAddress = new Map<string, string>(
    Object.entries(options.initialBytecodeByAddress ?? {}).map(
      ([address, bytecode]) => [address.toLowerCase(), bytecode],
    ),
  );

  const state: FixtureState = {
    metadataCallCount: 0,
    setCodeCalls: [],
    setOwnableStorageCalls: [],
    setInitializableStorageCalls: [],
    initializeFromEmptyProxyCalls: [],
    createMockCoprocessorCalls: [],
    dbInitCalls: [],
    activeMockCoprocessorSets: [],
  };

  let configuredInputVerifierThreshold = options.inputVerifierThreshold ?? 0n;
  let configuredInputVerifierSigners =
    options.inputVerifierSigners === undefined
      ? []
      : [...options.inputVerifierSigners];

  const hardhatMetadata =
    options.hardhatMetadata ??
    {
      chainId: constants.MOCK_INFRASTRUCTURE.LOCAL_CHAIN_ID,
      instanceId: `0x${"11".repeat(32)}`,
    };

  const fakeSigner = {
    async getAddress() {
      return signerAddress;
    },
  };

  const dependencies: Dependencies = {
    async getHardhatMetadata() {
      state.metadataCallCount += 1;
      if (options.throwOnMetadata !== undefined) {
        throw options.throwOnMetadata;
      }
      return hardhatMetadata;
    },
    async getCodeAt(_provider, address) {
      return bytecodeByAddress.get(address.toLowerCase()) ?? "0x";
    },
    async setCodeAt(_provider, address, deployedBytecode) {
      state.setCodeCalls.push({
        address,
        deployedBytecode,
      });
      bytecodeByAddress.set(address.toLowerCase(), deployedBytecode);
    },
    createReadonlyProvider() {
      return {
        async getSigner(index: number) {
          assert.equal(index, 0);
          return fakeSigner;
        },
      };
    },
    createContract(address) {
      const normalizedAddress = address.toLowerCase();
      const expectedExecutorAddress =
        constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.CoprocessorAddress.toLowerCase();

      if (normalizedAddress === expectedExecutorAddress) {
        return {
          async getACLAddress() {
            return (
              options.aclAddressFromExecutor ??
              constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.ACLAddress
            );
          },
          async getInputVerifierAddress() {
            return inputVerifierAddress;
          },
          async getHCULimitAddress() {
            return hcuLimitAddress;
          },
        };
      }

      if (normalizedAddress === inputVerifierAddress.toLowerCase()) {
        return {
          async getThreshold() {
            return configuredInputVerifierThreshold;
          },
          async getCoprocessorSigners() {
            return configuredInputVerifierSigners;
          },
          async initializeFromEmptyProxy(
            inputVerificationAddress: string,
            gatewayChainId: number,
            signers: readonly string[],
            threshold: number,
          ) {
            state.initializeFromEmptyProxyCalls.push({
              inputVerificationAddress,
              gatewayChainId,
              signers,
              threshold,
            });
            configuredInputVerifierThreshold = BigInt(threshold);
            configuredInputVerifierSigners = [...signers];
            return {
              async wait() {},
            };
          },
        };
      }

      return {};
    },
    async setOwnableStorage(_provider, address, ownerAddress) {
      state.setOwnableStorageCalls.push({
        address,
        ownerAddress,
      });
    },
    async setInitializableStorage(_provider, address, initializableState) {
      state.setInitializableStorageCalls.push({
        address,
        initialized: initializableState.initialized,
        initializing: initializableState.initializing,
      });
    },
    createFhevmDb() {
      return {
        async init(initialBlockNumber: number) {
          state.dbInitCalls.push(initialBlockNumber);
        },
      };
    },
    async createMockCoprocessor(_provider, config) {
      const coprocessorSigner = config.coprocessorSigners[0];
      assert.notEqual(coprocessorSigner, undefined);
      if (coprocessorSigner === undefined) {
        throw new Error("Expected coprocessor signer");
      }

      state.createMockCoprocessorCalls.push({
        coprocessorContractAddress: config.coprocessorContractAddress,
        inputVerifierContractAddress: config.inputVerifierContractAddress,
        coprocessorSignerAddress: await coprocessorSigner.getAddress(),
      });
      return createMockCoprocessor();
    },
    setActiveMockCoprocessor(mockCoprocessor) {
      state.activeMockCoprocessorSets.push(mockCoprocessor);
    },
  };

  return {
    provider,
    dependencies,
    state,
  };
}

describe("mock infrastructure", () => {
  it("returns false when hardhat metadata is unavailable", async () => {
    const fixture = createDependenciesFixture({
      throwOnMetadata: new Error("method not supported"),
    });

    const result = await ensureMockInfrastructure(
      fixture.provider,
      fixture.dependencies,
    );

    assert.equal(result, false);
    assert.equal(fixture.state.metadataCallCount, 1);
    assert.equal(fixture.state.setCodeCalls.length, 0);
    assert.equal(fixture.state.createMockCoprocessorCalls.length, 0);
  });

  it("returns false when the hardhat metadata chainId is not local", async () => {
    const fixture = createDependenciesFixture({
      hardhatMetadata: {
        chainId: 1,
        instanceId: `0x${"22".repeat(32)}`,
      },
    });

    const result = await ensureMockInfrastructure(
      fixture.provider,
      fixture.dependencies,
    );

    assert.equal(result, false);
    assert.equal(fixture.state.setCodeCalls.length, 0);
    assert.equal(fixture.state.createMockCoprocessorCalls.length, 0);
  });

  it("deploys and initializes missing mock infrastructure", async () => {
    const fixture = createDependenciesFixture();

    const result = await ensureMockInfrastructure(
      fixture.provider,
      fixture.dependencies,
    );

    assert.equal(result, true);
    assert.equal(fixture.state.setCodeCalls.length, 4);
    assert.equal(fixture.state.setOwnableStorageCalls.length, 1);
    assert.equal(
      fixture.state.setOwnableStorageCalls[0]?.address,
      constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.ACLAddress,
    );
    assert.equal(fixture.state.setInitializableStorageCalls.length, 1);
    assert.equal(fixture.state.initializeFromEmptyProxyCalls.length, 1);
    assert.deepEqual(fixture.state.initializeFromEmptyProxyCalls[0], {
      inputVerificationAddress:
        constants.MOCK_INFRASTRUCTURE.INPUT_VERIFICATION_ADDRESS,
      gatewayChainId: constants.MOCK_INFRASTRUCTURE.GATEWAY_CHAIN_ID,
      signers: ["0x0000000000000000000000000000000000000001"],
      threshold: constants.MOCK_INFRASTRUCTURE.INPUT_VERIFIER_THRESHOLD,
    });
    assert.deepEqual(fixture.state.dbInitCalls, [0]);
    assert.equal(fixture.state.createMockCoprocessorCalls.length, 1);
    assert.deepEqual(fixture.state.activeMockCoprocessorSets.length, 1);
  });

  it("keeps deployment idempotent while recreating a fresh coprocessor context", async () => {
    const fixture = createDependenciesFixture();

    await ensureMockInfrastructure(fixture.provider, fixture.dependencies);

    const setCodeCallCountAfterFirstRun = fixture.state.setCodeCalls.length;
    const initializeCallCountAfterFirstRun =
      fixture.state.initializeFromEmptyProxyCalls.length;
    const setInitializableStorageCallCountAfterFirstRun =
      fixture.state.setInitializableStorageCalls.length;
    const coprocessorCallCountAfterFirstRun =
      fixture.state.createMockCoprocessorCalls.length;

    const secondRunResult = await ensureMockInfrastructure(
      fixture.provider,
      fixture.dependencies,
    );

    assert.equal(secondRunResult, true);
    assert.equal(fixture.state.setCodeCalls.length, setCodeCallCountAfterFirstRun);
    assert.equal(
      fixture.state.initializeFromEmptyProxyCalls.length,
      initializeCallCountAfterFirstRun,
    );
    assert.equal(
      fixture.state.setInitializableStorageCalls.length,
      setInitializableStorageCallCountAfterFirstRun,
    );
    assert.equal(
      fixture.state.createMockCoprocessorCalls.length,
      coprocessorCallCountAfterFirstRun + 1,
    );
  });

  it("throws when a required host contract address contains non-empty mismatched bytecode", async () => {
    const fixture = createDependenciesFixture({
      initialBytecodeByAddress: {
        [constants.FHEVM_SOLIDITY_PACKAGE.LocalConfig.CoprocessorAddress]: "0x1234",
      },
    });

    await assert.rejects(
      ensureMockInfrastructure(fixture.provider, fixture.dependencies),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.match(error.message, /Unexpected FHEVMExecutor bytecode/);
        }
        return true;
      },
    );
  });

  it("throws when the deployed executor encodes an unexpected ACL address", async () => {
    const fixture = createDependenciesFixture({
      aclAddressFromExecutor: "0x0000000000000000000000000000000000000009",
    });

    await assert.rejects(
      ensureMockInfrastructure(fixture.provider, fixture.dependencies),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.match(error.message, /Unexpected ACL address returned by FHEVMExecutor/);
        }
        return true;
      },
    );
  });
});
