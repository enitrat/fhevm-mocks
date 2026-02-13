import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { HookContext } from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import type { HardhatFhevmRuntimeEnvironment } from "../../../src/types.js";

import hreHookHandlersFactory, {
  created,
  fhevmContext,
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
    const expectedFhevmApi: HardhatFhevmRuntimeEnvironment = {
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

    await created(
      hookContext,
      hardhatRuntimeEnvironment,
      async () => FakeFhevmEnvironment,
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
  } as unknown as HookContext;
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
  } as unknown as HardhatRuntimeEnvironment;
}
