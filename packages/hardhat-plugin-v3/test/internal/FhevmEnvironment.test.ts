import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it } from "node:test";

import type { MinimalProvider } from "@fhevm/mock-utils";
import { FhevmType, MockCoprocessor } from "@fhevm/mock-utils";
import { AbiCoder, getAddress, zeroPadValue } from "ethers";
import type { TransactionReceipt } from "ethers";
import { FhevmEnvironment } from "../../src/internal/FhevmEnvironment.ts";
import { setActiveMockCoprocessor } from "../../src/internal/mock-coprocessor-context.ts";
import {
  clearLatestProvider,
  setLatestProvider,
} from "../../src/internal/provider-context.ts";
import { isRecord } from "../../src/internal/type-guards.ts";
import { createHardhatRuntimeEnvironment } from "./hook-handlers/fixtures.ts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000";
const SAMPLE_EUINT32_HANDLE =
  "0x1e1833da4594d39716eafa184c12b768f44035ac1aff0000000000007a690400";
const COPROCESSOR_CONFIG_STORAGE_LOCATION =
  0x9e7b61f58c47dc699ac88507c4f5bb9f121c03808c5676a8078fe583e4649700n;
const MOCK_ACL_ADDRESS = getAddress("0x00000000000000000000000000000000000000a1");
const MOCK_COPROCESSOR_ADDRESS = getAddress(
  "0x00000000000000000000000000000000000000a2",
);
const MOCK_KMS_VERIFIER_ADDRESS = getAddress(
  "0x00000000000000000000000000000000000000a3",
);

type EncryptedInputBuilder = {
  readonly add8: (value: unknown) => EncryptedInputBuilder;
  readonly add16: (value: unknown) => EncryptedInputBuilder;
  readonly add32: (value: unknown) => EncryptedInputBuilder;
  readonly add64: (value: unknown) => EncryptedInputBuilder;
  readonly add128: (value: unknown) => EncryptedInputBuilder;
  readonly add256: (value: unknown) => EncryptedInputBuilder;
  readonly addBool: (value: unknown) => EncryptedInputBuilder;
  readonly addAddress: (value: unknown) => EncryptedInputBuilder;
  readonly encrypt: () => Promise<{
    readonly handles: readonly Uint8Array[];
    readonly inputProof: Uint8Array;
  }>;
};

type MockCoprocessorMethods = Pick<
  MockCoprocessor,
  "queryHandlesBytes32AsHex" | "handleEvmRevert"
>;
type MockQueryHandlesBytes32AsHex = MockCoprocessorMethods["queryHandlesBytes32AsHex"];
type MockHandleEvmRevert = MockCoprocessorMethods["handleEvmRevert"];

function assertEncryptedInputBuilder(value: unknown): asserts value is EncryptedInputBuilder {
  if (isRecord(value) === false) {
    throw new Error("Expected encrypted input builder object");
  }

  const add8 = value["add8"];
  const add16 = value["add16"];
  const add32 = value["add32"];
  const add64 = value["add64"];
  const add128 = value["add128"];
  const add256 = value["add256"];
  const addBool = value["addBool"];
  const addAddress = value["addAddress"];
  const encrypt = value["encrypt"];

  if (
    typeof add8 !== "function" ||
    typeof add16 !== "function" ||
    typeof add32 !== "function" ||
    typeof add64 !== "function" ||
    typeof add128 !== "function" ||
    typeof add256 !== "function" ||
    typeof addBool !== "function" ||
    typeof addAddress !== "function" ||
    typeof encrypt !== "function"
  ) {
    throw new Error("Expected encrypted input builder methods");
  }
}

function withFhevmType(handleBytes32: string, fhevmType: FhevmType): string {
  const fhevmTypeHex = fhevmType.toString(16).padStart(2, "0");
  return `${handleBytes32.slice(0, 62)}${fhevmTypeHex}${handleBytes32.slice(64)}`;
}

function createMockCoprocessor(
  overrides: Partial<MockCoprocessorMethods>,
): MockCoprocessor {
  class TestMockCoprocessor extends MockCoprocessor {
    readonly #queryHandlesBytes32AsHexImpl: MockQueryHandlesBytes32AsHex;
    readonly #handleEvmRevertImpl: MockHandleEvmRevert;

    public constructor(overriddenMethods: Partial<MockCoprocessorMethods>) {
      super();

      const queryHandlesBytes32AsHex =
        overriddenMethods["queryHandlesBytes32AsHex"];
      const handleEvmRevert = overriddenMethods["handleEvmRevert"];
      this.#queryHandlesBytes32AsHexImpl =
        queryHandlesBytes32AsHex ??
        (async () => {
          return [];
        });
      this.#handleEvmRevertImpl =
        handleEvmRevert ??
        (async () => {});
    }

    public override queryHandlesBytes32AsHex(
      handles: string[],
    ): ReturnType<MockQueryHandlesBytes32AsHex> {
      return this.#queryHandlesBytes32AsHexImpl(handles);
    }

    public override handleEvmRevert(
      newBlockNumber: number,
    ): ReturnType<MockHandleEvmRevert> {
      return this.#handleEvmRevertImpl(newBlockNumber);
    }
  }

  return new TestMockCoprocessor(overrides);
}

function createAclAllowingProvider(): MinimalProvider {
  const abiCoder = AbiCoder.defaultAbiCoder();

  return {
    async request(requestArguments) {
      const method = requestArguments["method"];

      if (method === "eth_chainId") {
        return "0x7a69";
      }

      if (method === "eth_getStorageAt") {
        const params = requestArguments["params"];
        if (Array.isArray(params) === false) {
          throw new Error("Expected eth_getStorageAt params");
        }

        const storageLocation = params[1];
        if (typeof storageLocation !== "string") {
          throw new Error("Expected storage location parameter");
        }

        const slotIndex = BigInt(storageLocation);
        if (slotIndex === COPROCESSOR_CONFIG_STORAGE_LOCATION) {
          return zeroPadValue(MOCK_ACL_ADDRESS, 32);
        }
        if (slotIndex === COPROCESSOR_CONFIG_STORAGE_LOCATION + 1n) {
          return zeroPadValue(MOCK_COPROCESSOR_ADDRESS, 32);
        }
        if (slotIndex === COPROCESSOR_CONFIG_STORAGE_LOCATION + 2n) {
          return zeroPadValue(MOCK_KMS_VERIFIER_ADDRESS, 32);
        }

        return zeroPadValue(ZERO_ADDRESS, 32);
      }

      if (method === "eth_call") {
        return abiCoder.encode(["bool"], [true]);
      }

      throw new Error(`Unexpected RPC method '${method}'`);
    },
  };
}

describe("FhevmEnvironment", () => {
  it("initializes externalFhevmApi with mock defaults", async () => {
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);

    const fhevmApi = fhevmEnvironment.externalFhevmApi;
    assert.equal(fhevmApi.isMock, true);
    assert.deepEqual(fhevmApi.parseCoprocessorEvents(undefined), []);
    const transactionReceiptStub = {} as TransactionReceipt;
    assert.deepEqual(
      // Mock mode currently ignores transaction receipt contents.
      fhevmApi.computeTransactionHCU(transactionReceiptStub),
      {
        totalCost: 0n,
      },
    );
    assert.deepEqual(
      fhevmApi.createEIP712("0x1234", [ZERO_ADDRESS], "1", 7),
      {
        publicKey: "0x1234",
        contractAddresses: [ZERO_ADDRESS],
        startTimestamp: "1",
        durationDays: 7,
      },
    );
    assert.deepEqual(fhevmApi.generateKeypair(), {
      publicKey: ZERO_HASH,
      privateKey: ZERO_HASH,
    });

    await assert.doesNotReject(
      fhevmApi.userDecrypt({
        handles: [],
        privateKey: "",
        publicKey: "",
        signature: "",
        contractAddresses: [ZERO_ADDRESS],
        userAddress: ZERO_ADDRESS,
        startTimestamp: String(Math.floor(Date.now() / 1000)),
        durationDays: "1",
      }),
    );
    await assert.doesNotReject(fhevmApi.publicDecrypt([]));
    await assert.rejects(
      fhevmApi.assertCoprocessorInitialized(ZERO_ADDRESS),
      /Unable to access a network provider for fhevm operations/,
    );
    await assert.rejects(
      fhevmApi.getCoprocessorConfig(ZERO_ADDRESS),
      /Unable to access a network provider for fhevm operations/,
    );
    await assert.doesNotReject(fhevmApi.getRelayerMetadata());
    assert.equal(
      await fhevmApi.tryParseFhevmError(new Error("test")),
      undefined,
    );
    await assert.rejects(
      fhevmApi.userDecryptEbool(ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS),
      /Invalid encrypted handle/,
    );
    await assert.rejects(
      fhevmApi.publicDecryptEbool(ZERO_ADDRESS),
      /Invalid encrypted handle/,
    );
    await assert.rejects(
      fhevmApi.publicDecryptEuint(FhevmType.euint8, ZERO_ADDRESS),
      /Invalid encrypted handle/,
    );
    await assert.rejects(
      fhevmApi.userDecryptEuint(
        FhevmType.euint8,
        ZERO_ADDRESS,
        ZERO_ADDRESS,
        ZERO_ADDRESS,
      ),
      /Invalid encrypted handle/,
    );
    await assert.rejects(
      fhevmApi.userDecryptEaddress(ZERO_ADDRESS, ZERO_ADDRESS, ZERO_ADDRESS),
      /Invalid encrypted handle/,
    );
    await assert.rejects(
      fhevmApi.publicDecryptEaddress(ZERO_ADDRESS),
      /Invalid encrypted handle/,
    );
  });

  it("resolves revertedWithCustomErrorArgs interface from artifacts", async () => {
    const temporaryProjectDirectory = await mkdtemp(
      join(tmpdir(), "fhevm-v3-artifacts-"),
    );
    const artifactsDirectory = join(temporaryProjectDirectory, "artifacts");
    const artifactOutputDirectory = join(
      artifactsDirectory,
      "contracts",
      "TestErrors.sol",
    );

    try {
      await mkdir(artifactOutputDirectory, {
        recursive: true,
      });
      await writeFile(
        join(artifactOutputDirectory, "TestErrors.json"),
        JSON.stringify({
          contractName: "TestErrors",
          abi: [
            {
              type: "error",
              name: "InvalidHandle",
              inputs: [],
            },
          ],
        }),
        "utf8",
      );

      const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
      const hardhatConfig = hardhatRuntimeEnvironment["config"] as {
        paths?: {
          artifacts?: string;
        };
      };
      hardhatConfig["paths"] = {
        artifacts: artifactsDirectory,
      };

      const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
      const [customErrorContractArg, customErrorName] =
        fhevmEnvironment.externalFhevmApi.revertedWithCustomErrorArgs(
          "TestErrors",
          "InvalidHandle",
        );

      assert.equal(customErrorName, "InvalidHandle");
      const customErrorFragment =
        customErrorContractArg["interface"].getError("InvalidHandle");
      assert.notEqual(customErrorFragment, null);
      if (customErrorFragment === null) {
        return;
      }

      assert.equal(customErrorFragment["name"], "InvalidHandle");
    } finally {
      await rm(temporaryProjectDirectory, {
        recursive: true,
        force: true,
      });
    }
  });

  it("fails decrypt operations without an active connection provider", async () => {
    clearLatestProvider();
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;

    await assert.rejects(
      fhevmApi.publicDecrypt([SAMPLE_EUINT32_HANDLE]),
      /Unable to access a network provider for fhevm operations/,
    );
  });

  it("loads coprocessor config through the active provider", async () => {
    clearLatestProvider();
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;

    setLatestProvider(createAclAllowingProvider());

    try {
      await assert.doesNotReject(fhevmApi.assertCoprocessorInitialized(ZERO_ADDRESS));
      assert.deepEqual(await fhevmApi.getCoprocessorConfig(ZERO_ADDRESS), {
        ACLAddress: MOCK_ACL_ADDRESS,
        CoprocessorAddress: MOCK_COPROCESSOR_ADDRESS,
        KMSVerifierAddress: MOCK_KMS_VERIFIER_ADDRESS,
      });
    } finally {
      clearLatestProvider();
    }
  });

  it("decrypts euint, ebool, and eaddress values with an active mock coprocessor", async () => {
    setActiveMockCoprocessor(undefined);
    clearLatestProvider();

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;

    const eboolHandle = withFhevmType(SAMPLE_EUINT32_HANDLE, FhevmType.ebool);
    const eaddressHandle = withFhevmType(
      SAMPLE_EUINT32_HANDLE,
      FhevmType.eaddress,
    );
    const expectedAddress = getAddress("0x0000000000000000000000000000000000001234");
    const contractAddress = getAddress("0x0000000000000000000000000000000000004321");
    const userAddress = getAddress("0x0000000000000000000000000000000000005678");
    const clearTextByHandle: Record<string, string> = {
      [SAMPLE_EUINT32_HANDLE]: "0x7b",
      [eboolHandle]: "0x01",
      [eaddressHandle]: "0x1234",
    };
    const mockCoprocessor = createMockCoprocessor({
      async queryHandlesBytes32AsHex(handles: readonly string[]) {
        return handles.map((handle) => clearTextByHandle[handle] ?? "0x");
      },
    });

    setActiveMockCoprocessor(mockCoprocessor);
    setLatestProvider(createAclAllowingProvider());

    try {
      assert.equal(
        await fhevmApi.publicDecryptEuint(FhevmType.euint32, SAMPLE_EUINT32_HANDLE),
        123n,
      );
      assert.equal(await fhevmApi.publicDecryptEbool(eboolHandle), true);
      assert.equal(await fhevmApi.publicDecryptEaddress(eaddressHandle), expectedAddress);
      assert.deepEqual(
        await fhevmApi.publicDecrypt([
          SAMPLE_EUINT32_HANDLE,
          eboolHandle,
          eaddressHandle,
        ]),
        [123n, true, expectedAddress],
      );
      assert.equal(
        await fhevmApi.userDecryptEuint(
          FhevmType.euint32,
          SAMPLE_EUINT32_HANDLE,
          contractAddress,
          userAddress,
        ),
        123n,
      );
      assert.equal(
        await fhevmApi.userDecryptEbool(
          eboolHandle,
          contractAddress,
          userAddress,
        ),
        true,
      );
      assert.equal(
        await fhevmApi.userDecryptEaddress(
          eaddressHandle,
          contractAddress,
          userAddress,
        ),
        expectedAddress,
      );

      assert.deepEqual(
        await fhevmApi.userDecrypt({
          handles: [
            {
              handle: eboolHandle,
              contractAddress,
            },
            {
              handle: eaddressHandle,
              contractAddress,
            },
          ],
          privateKey: "",
          publicKey: "",
          signature: "",
          contractAddresses: [contractAddress],
          userAddress,
          startTimestamp: String(Math.floor(Date.now() / 1000)),
          durationDays: "1",
        }),
        {
          [eboolHandle]: true,
          [eaddressHandle]: expectedAddress,
        },
      );
    } finally {
      setActiveMockCoprocessor(undefined);
      clearLatestProvider();
    }
  });

  it("rejects userDecryptEbool and userDecryptEaddress when ACL validation fails", async () => {
    setActiveMockCoprocessor(undefined);
    clearLatestProvider();

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;
    const eboolHandle = withFhevmType(SAMPLE_EUINT32_HANDLE, FhevmType.ebool);
    const eaddressHandle = withFhevmType(
      SAMPLE_EUINT32_HANDLE,
      FhevmType.eaddress,
    );
    const sameAddress = getAddress("0x0000000000000000000000000000000000009abc");
    const mockCoprocessor = createMockCoprocessor({
      async queryHandlesBytes32AsHex(_handles: readonly string[]) {
        throw new Error("Expected ACL validation to fail before querying handle");
      },
    });

    setLatestProvider(createAclAllowingProvider());
    setActiveMockCoprocessor(mockCoprocessor);

    try {
      await assert.rejects(
        fhevmApi.userDecryptEbool(eboolHandle, sameAddress, sameAddress),
        /User decrypt ACL check failed/,
      );
      await assert.rejects(
        fhevmApi.userDecryptEaddress(
          eaddressHandle,
          sameAddress,
          sameAddress,
        ),
        /User decrypt ACL check failed/,
      );
    } finally {
      setActiveMockCoprocessor(undefined);
      clearLatestProvider();
    }
  });

  it("rejects userDecrypt when a handle contract is not listed in contractAddresses", async () => {
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;
    const eboolHandle = withFhevmType(SAMPLE_EUINT32_HANDLE, FhevmType.ebool);

    await assert.rejects(
      fhevmApi.userDecrypt({
        handles: [
          {
            handle: eboolHandle,
            contractAddress: getAddress("0x0000000000000000000000000000000000001234"),
          },
        ],
        privateKey: "",
        publicKey: "",
        signature: "",
        contractAddresses: [
          getAddress("0x0000000000000000000000000000000000009876"),
        ],
        userAddress: getAddress("0x0000000000000000000000000000000000005678"),
        startTimestamp: String(Math.floor(Date.now() / 1000)),
        durationDays: "1",
      }),
      /address is not listed in contractAddresses/,
    );
  });

  it("rejects userDecryptEuint when user address is invalid", async () => {
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;
    const mockCoprocessor = createMockCoprocessor({
      async queryHandlesBytes32AsHex(_handles: readonly string[]) {
        return ["0x01"];
      },
    });

    setActiveMockCoprocessor(mockCoprocessor);

    try {
      await assert.rejects(
        fhevmApi.userDecryptEuint(
          FhevmType.euint32,
          SAMPLE_EUINT32_HANDLE,
          getAddress("0x0000000000000000000000000000000000001234"),
          "not-an-address",
        ),
        /Invalid user address/,
      );
    } finally {
      setActiveMockCoprocessor(undefined);
    }
  });

  it("delegates evm_revert synchronization to the active mock coprocessor", async () => {
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const revertedBlockNumbers: number[] = [];
    const mockCoprocessor = createMockCoprocessor({
      async handleEvmRevert(newBlockNumber: number) {
        revertedBlockNumbers.push(newBlockNumber);
      },
    });

    setActiveMockCoprocessor(mockCoprocessor);

    try {
      await fhevmEnvironment.handleEvmRevert(27);
      assert.deepEqual(revertedBlockNumbers, [27]);
    } finally {
      setActiveMockCoprocessor(undefined);
    }
  });

  it("throws when evm_revert synchronization is requested without a mock coprocessor", async () => {
    setActiveMockCoprocessor(undefined);

    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);

    await assert.rejects(
      fhevmEnvironment.handleEvmRevert(99),
      /Unable to synchronize evm_revert: mock coprocessor is not initialized/,
    );
  });

  it("returns stub debugger values", async () => {
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const debuggerApi = fhevmEnvironment.externalFhevmApi.debugger;

    await assert.doesNotReject(
      debuggerApi.createDecryptionSignatures([ZERO_ADDRESS], [1n]),
    );
    await assert.doesNotReject(debuggerApi.decryptEbool(1));
    await assert.doesNotReject(debuggerApi.decryptEuint(FhevmType.euint8, 1));
    await assert.doesNotReject(debuggerApi.decryptEaddress(1));

    assert.equal(typeof debuggerApi.createHandleCoder(), "object");
    assert.equal(await debuggerApi.decryptEbool(1), false);
    assert.equal(await debuggerApi.decryptEuint(FhevmType.euint8, 1), 0n);
    assert.equal(await debuggerApi.decryptEaddress(1), ZERO_ADDRESS);
  });

  it("creates encrypted input builder with add methods and fails to encrypt without provider access", async () => {
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;

    const encryptedInputBuilder = fhevmApi.createEncryptedInput(
      ZERO_ADDRESS,
      ZERO_ADDRESS,
    );
    assertEncryptedInputBuilder(encryptedInputBuilder);

    assert.equal(encryptedInputBuilder.add8(1n), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.add16(2n), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.add32(3n), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.add64(4n), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.add128(5n), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.add256(6n), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.addBool(true), encryptedInputBuilder);
    assert.equal(encryptedInputBuilder.addAddress(ZERO_ADDRESS), encryptedInputBuilder);

    await assert.rejects(
      encryptedInputBuilder.encrypt(),
      /Unable to access a network provider/,
    );
  });
});
