import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmHandleCoder } from "@fhevm/mock-utils";
import { HardhatError } from "@nomicfoundation/hardhat-errors";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import type { HardhatFhevmRuntimeEnvironment } from "../../../src/types.js";
import {
  createHardhatRuntimeEnvironment,
  createHookContext,
} from "./fixtures.ts";

import hreHookHandlersFactory, {
  created,
  createCreatedHookHandler,
  fhevmContext,
  isFhevmEnvironmentModule,
  loadFhevmEnvironment,
} from "../../../src/internal/hook-handlers/hre.ts";

describe("hre hook handlers", () => {
  it("returns the created hook handler", async () => {
    const hookHandlers = await hreHookHandlersFactory();

    assert.equal(hookHandlers.created, created);
    assert.deepEqual(Object.keys(hookHandlers), ["created"]);
  });

  it("initializes fhevm context and attaches fhevm api on hre", async () => {
    fhevmContext["fhevmEnv"] = undefined;

    const hookContext = createHookContext();
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const expectedFhevmApi = createMockFhevmApi();
    let constructorInvocationCount = 0;
    let constructorHardhatRuntimeEnvironment: HardhatRuntimeEnvironment | undefined;

    class FakeFhevmEnvironment {
      public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

      constructor(hre: HardhatRuntimeEnvironment) {
        constructorInvocationCount += 1;
        constructorHardhatRuntimeEnvironment = hre;
        this.externalFhevmApi = expectedFhevmApi;
      }
    }

    const createdHookHandler = createCreatedHookHandler(
      async () => FakeFhevmEnvironment,
    );

    await createdHookHandler(
      hookContext,
      hardhatRuntimeEnvironment,
    );

    assert.equal(constructorInvocationCount, 1);
    assert.equal(
      constructorHardhatRuntimeEnvironment,
      hardhatRuntimeEnvironment,
    );

    const storedFhevmEnvironment = fhevmContext["fhevmEnv"];
    assert.notEqual(storedFhevmEnvironment, undefined);
    if (storedFhevmEnvironment === undefined) {
      return;
    }

    assert.equal(
      storedFhevmEnvironment["externalFhevmApi"],
      expectedFhevmApi,
    );

    assert.equal(hardhatRuntimeEnvironment["fhevm"], expectedFhevmApi);
  });

  it("throws a hardhat assertion error when loaded module is invalid", async () => {
    await assert.rejects(
      loadFhevmEnvironment(async () => ({
        fhevmEnvironment: class {},
      })),
      (error: unknown): boolean => {
        assert.equal(
          HardhatError.isHardhatError(
            error,
            HardhatError.ERRORS.CORE.INTERNAL.ASSERTION_ERROR,
          ),
          true,
        );

        return true;
      },
    );
  });

  it("returns constructor when FhevmEnvironment module is valid", async () => {
    class FakeFhevmEnvironment {
      public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

      public constructor(_hre: HardhatRuntimeEnvironment) {
        this.externalFhevmApi = createMockFhevmApi();
      }
    }

    const constructor = await loadFhevmEnvironment(async () => ({
      FhevmEnvironment: FakeFhevmEnvironment,
    }));

    assert.equal(constructor, FakeFhevmEnvironment);
  });

  it("returns true when FhevmEnvironment module shape is valid", () => {
    class FakeFhevmEnvironment {
      public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

      public constructor(_hre: HardhatRuntimeEnvironment) {
        this.externalFhevmApi = createMockFhevmApi();
      }
    }

    assert.equal(
      isFhevmEnvironmentModule({
        FhevmEnvironment: FakeFhevmEnvironment,
      }),
      true,
    );
  });

  it("returns false when FhevmEnvironment module shape is invalid", () => {
    assert.equal(isFhevmEnvironmentModule(undefined), false);
    assert.equal(isFhevmEnvironmentModule(null), false);
    assert.equal(
      isFhevmEnvironmentModule({
        FhevmEnvironment: "not a constructor",
      }),
      false,
    );
  });

  it("propagates constructor errors from FhevmEnvironment", async () => {
    const hookContext = createHookContext();
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const expectedError = new Error("constructor failed");

    class ThrowingFhevmEnvironment {
      public readonly externalFhevmApi = createMockFhevmApi();

      constructor(_hre: HardhatRuntimeEnvironment) {
        throw expectedError;
      }
    }

    const createdHookHandler = createCreatedHookHandler(
      async () => ThrowingFhevmEnvironment,
    );

    await assert.rejects(
      createdHookHandler(hookContext, hardhatRuntimeEnvironment),
      expectedError,
    );
  });

  it("throws when fhevm context is accessed before initialization", () => {
    fhevmContext["fhevmEnv"] = undefined;

    assert.throws(
      () => fhevmContext["get"](),
      (error: unknown): boolean =>
        HardhatError.isHardhatError(
          error,
          HardhatError.ERRORS.CORE.INTERNAL.ASSERTION_ERROR,
        ),
    );
  });
});

function createMockFhevmApi(): HardhatFhevmRuntimeEnvironment {
  return {
    isMock: true,
    debugger: {
      createHandleCoder() {
        return new FhevmHandleCoder(
          "0x0000000000000000000000000000000000000000",
          31337,
        );
      },
      async createDecryptionSignatures() {
        return [];
      },
      async decryptEbool() {
        return true;
      },
      async decryptEuint() {
        return 7n;
      },
      async decryptEaddress() {
        return "0x0000000000000000000000000000000000000000";
      },
    },
    async initializeCLIApi() {},
    parseCoprocessorEvents() {
      return [];
    },
    computeTransactionHCU() {
      return {
        totalCost: 0n,
      };
    },
    async assertCoprocessorInitialized() {},
    async getCoprocessorConfig() {
      return {
        ACLAddress: "0x0000000000000000000000000000000000000000",
        CoprocessorAddress: "0x0000000000000000000000000000000000000000",
        KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
      };
    },
    async getRelayerMetadata() {
      return {
        version: "0.0.0",
        chainId: 31337,
        gatewayChainId: 31337,
        ACLAddress: "0x0000000000000000000000000000000000000000",
        CoprocessorAddress: "0x0000000000000000000000000000000000000000",
        KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
        InputVerifierAddress: "0x0000000000000000000000000000000000000000",
        relayerSignerAddress: "0x0000000000000000000000000000000000000000",
      };
    },
    revertedWithCustomErrorArgs(_contractName: string, customErrorName: string) {
      return [{ interface: {} }, customErrorName] as const;
    },
    async tryParseFhevmError() {
      return undefined;
    },
    createEncryptedInput() {
      return {};
    },
    createEIP712() {
      return {};
    },
    generateKeypair() {
      return {
        publicKey:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
        privateKey:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
      };
    },
    async userDecrypt() {
      return {};
    },
    async publicDecrypt() {
      return [];
    },
    async userDecryptEbool() {
      return true;
    },
    async publicDecryptEbool() {
      return true;
    },
    async userDecryptEuint() {
      return 7n;
    },
    async publicDecryptEuint() {
      return 7n;
    },
    async userDecryptEaddress() {
      return "0x0000000000000000000000000000000000000000";
    },
    async publicDecryptEaddress() {
      return "0x0000000000000000000000000000000000000000";
    },
  };
}
