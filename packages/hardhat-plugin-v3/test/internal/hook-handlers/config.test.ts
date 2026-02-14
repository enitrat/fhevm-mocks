import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type {
  ConfigurationVariableResolver,
  HardhatUserConfig,
  ResolvedConfigurationVariable,
} from "hardhat/types/config";

import configHookHandlersFactory from "../../../src/internal/hook-handlers/config.ts";

describe("config hook handlers", () => {
  it("returns the extendUserConfig, validateUserConfig, and resolveUserConfig hook handlers", async () => {
    const hookHandlers = await configHookHandlersFactory();

    assert.deepEqual(Object.keys(hookHandlers), [
      "extendUserConfig",
      "validateUserConfig",
      "resolveUserConfig",
    ]);
    assert.equal(typeof hookHandlers.extendUserConfig, "function");
    assert.equal(typeof hookHandlers.validateUserConfig, "function");
    assert.equal(typeof hookHandlers.resolveUserConfig, "function");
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

  it("forwards the user config and resolver to the next resolveUserConfig handler", async () => {
    const hookHandlers = await configHookHandlersFactory();
    const maybeResolveUserConfig = hookHandlers.resolveUserConfig;
    assert.notEqual(maybeResolveUserConfig, undefined);
    if (maybeResolveUserConfig === undefined) {
      return;
    }

    const userConfig: HardhatUserConfig = {
      paths: {
        cache: "cache",
      },
    };
    const expectedError = new Error("resolveUserConfig next handler error");
    const resolvedConfigurationVariable: ResolvedConfigurationVariable = {
      _type: "ResolvedConfigurationVariable",
      format: "string",
      get: async () => "value",
      getUrl: async () => "http://localhost",
      getBigInt: async () => 1n,
      getHexString: async () => "0x01",
    };
    const resolveConfigurationVariable: ConfigurationVariableResolver = (
      _variableOrString,
    ) => resolvedConfigurationVariable;

    let nextInvocationCount = 0;
    let forwardedUserConfig: HardhatUserConfig | undefined;
    let forwardedResolver: ConfigurationVariableResolver | undefined;

    await assert.rejects(
      async () =>
        maybeResolveUserConfig(
          userConfig,
          resolveConfigurationVariable,
          async (
            nextUserConfig: HardhatUserConfig,
            nextResolveConfigurationVariable: ConfigurationVariableResolver,
          ): Promise<never> => {
            nextInvocationCount += 1;
            forwardedUserConfig = nextUserConfig;
            forwardedResolver = nextResolveConfigurationVariable;
            throw expectedError;
          },
        ),
      (error: unknown): boolean => error === expectedError,
    );

    assert.equal(nextInvocationCount, 1);
    assert.equal(forwardedUserConfig, userConfig);
    assert.equal(forwardedResolver, resolveConfigurationVariable);
  });
});
