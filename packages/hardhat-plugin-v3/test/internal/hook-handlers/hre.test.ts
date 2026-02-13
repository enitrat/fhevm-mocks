import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { HardhatError } from "@nomicfoundation/hardhat-errors";
import type { HookContext } from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import type { HardhatFhevmRuntimeEnvironment } from "../../../src/types.js";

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
      public readonly externalFhevmAPI: HardhatFhevmRuntimeEnvironment;

      constructor(hre: HardhatRuntimeEnvironment) {
        constructorInvocationCount += 1;
        constructorHardhatRuntimeEnvironment = hre;
        this.externalFhevmAPI = expectedFhevmApi;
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
      storedFhevmEnvironment["externalFhevmAPI"],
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
      public readonly externalFhevmAPI = createMockFhevmApi();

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

function createHookContext(): HookContext {
  return {
    config: {},
    userConfig: {},
    globalOptions: {},
    interruptions: {},
    versions: {
      hardhat: "3.0.0",
      edr: "0.0.0",
    },
    hooks: {},
  } as HookContext;
}

function createHardhatRuntimeEnvironment(): HardhatRuntimeEnvironment {
  return {
    config: {},
    userConfig: {},
    globalOptions: {},
    interruptions: {},
    versions: {
      hardhat: "3.0.0",
      edr: "0.0.0",
    },
  } as HardhatRuntimeEnvironment;
}

function createMockFhevmApi(): HardhatFhevmRuntimeEnvironment {
  return {
    isMock: true,
    debugger: {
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
    async userDecrypt() {
      return {};
    },
    async publicDecrypt() {
      return [];
    },
  };
}
