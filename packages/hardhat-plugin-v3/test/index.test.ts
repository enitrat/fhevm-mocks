import assert from "node:assert/strict";
import { describe, it } from "node:test";

import hardhatPlugin from "../src/index.ts";

describe("hardhat plugin", () => {
  it("exports expected plugin metadata", () => {
    assert.equal(hardhatPlugin.id, "fhevm-hardhat-plugin-v3");
    assert.equal(hardhatPlugin.npmPackage, "@fhevm/hardhat-plugin-v3");
  });

  it("exports config, hre, and network hook handlers", () => {
    const hookHandlers = hardhatPlugin.hookHandlers;
    assert.notEqual(hookHandlers, undefined);
    if (hookHandlers === undefined) {
      return;
    }

    assert.deepEqual(Object.keys(hookHandlers), [
      "config",
      "hre",
      "network",
    ]);
  });

  it("uses default export for plugin object", async () => {
    const indexModule = await import("../src/index.ts");
    assert.equal(indexModule.default, hardhatPlugin);
  });

  it("declares hardhat ethers dependency", async () => {
    const dependenciesFactory = hardhatPlugin.dependencies;
    assert.notEqual(dependenciesFactory, undefined);
    if (dependenciesFactory === undefined) {
      return;
    }

    const dependencies = await dependenciesFactory();

    assert.equal(dependencies.length, 1);

    const [dependencyModulePromise] = dependencies;
    assert.notEqual(dependencyModulePromise, undefined);
    if (dependencyModulePromise === undefined) {
      return;
    }

    const dependencyModule = await dependencyModulePromise;

    assert.equal(typeof dependencyModule, "object");
    assert.notEqual(dependencyModule, null);
  });
});
