import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { HardhatUserConfig } from "hardhat/types/config";

import configHookHandlersFactory from "../../../src/internal/hook-handlers/config.ts";

describe("config hook handlers", () => {
  it("returns the extendUserConfig and validateUserConfig hook handlers", async () => {
    const hookHandlers = await configHookHandlersFactory();

    assert.deepEqual(Object.keys(hookHandlers), [
      "extendUserConfig",
      "validateUserConfig",
    ]);
    assert.equal(typeof hookHandlers.extendUserConfig, "function");
    assert.equal(typeof hookHandlers.validateUserConfig, "function");
  });

  it("forwards the user config to the next handler and returns its result", async () => {
    const hookHandlers = await configHookHandlersFactory();
    const maybeExtendUserConfig = hookHandlers.extendUserConfig;
    assert.notEqual(maybeExtendUserConfig, undefined);
    if (maybeExtendUserConfig === undefined) {
      return;
    }

    const userConfig: HardhatUserConfig = {};
    const expectedConfig: HardhatUserConfig = {
      paths: {
        cache: "cache",
      },
    };
    let nextInvocationCount = 0;
    let forwardedConfig: HardhatUserConfig | undefined;

    const actualConfig = await maybeExtendUserConfig(
      userConfig,
      async (nextConfig: HardhatUserConfig): Promise<HardhatUserConfig> => {
        nextInvocationCount += 1;
        forwardedConfig = nextConfig;
        return expectedConfig;
      },
    );

    assert.equal(nextInvocationCount, 1);
    assert.equal(forwardedConfig, userConfig);
    assert.equal(actualConfig, expectedConfig);
  });

  it("returns no validation errors for user config", async () => {
    const hookHandlers = await configHookHandlersFactory();
    const maybeValidateUserConfig = hookHandlers.validateUserConfig;
    assert.notEqual(maybeValidateUserConfig, undefined);
    if (maybeValidateUserConfig === undefined) {
      return;
    }

    const userConfig: HardhatUserConfig = {
      paths: {
        cache: "cache",
      },
    };

    const actualValidationErrors = await maybeValidateUserConfig(userConfig);

    assert.deepEqual(actualValidationErrors, []);
  });
});
