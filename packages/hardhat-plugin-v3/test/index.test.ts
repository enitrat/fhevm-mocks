import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

const INDEX_MODULE_PATH = new URL("../src/index.ts", import.meta.url);

describe("hardhat plugin", () => {
  it("declares expected plugin metadata", async () => {
    const indexModuleSource = await readFile(INDEX_MODULE_PATH, "utf8");

    assert.match(indexModuleSource, /id:\s*"fhevm-hardhat-plugin-v3"/);
    assert.match(indexModuleSource, /npmPackage:\s*"@fhevm\/hardhat-plugin-v3"/);
  });

  it("declares config, hre, and network hook handlers", async () => {
    const indexModuleSource = await readFile(INDEX_MODULE_PATH, "utf8");

    assert.match(indexModuleSource, /hookHandlers:\s*{\s*config:/s);
    assert.match(indexModuleSource, /hookHandlers:\s*{[\s\S]*\bhre:/s);
    assert.match(indexModuleSource, /hookHandlers:\s*{[\s\S]*\bnetwork:/s);
    assert.match(
      indexModuleSource,
      /config:\s*\(\)\s*=>\s*import\("\.\/internal\/hook-handlers\/config\.js"\)/,
    );
    assert.match(
      indexModuleSource,
      /hre:\s*\(\)\s*=>\s*import\("\.\/internal\/hook-handlers\/hre\.js"\)/,
    );
    assert.match(
      indexModuleSource,
      /network:\s*\(\)\s*=>\s*import\("\.\/internal\/hook-handlers\/network\.js"\)/,
    );
  });

  it("declares hardhat ethers dependency", async () => {
    const indexModuleSource = await readFile(INDEX_MODULE_PATH, "utf8");

    assert.match(
      indexModuleSource,
      /dependencies:\s*\(\)\s*=>\s*\[\s*import\("@nomicfoundation\/hardhat-ethers"\)\s*],/,
    );
  });

  it("registers declarative fhevm tasks", async () => {
    const indexModuleSource = await readFile(INDEX_MODULE_PATH, "utf8");

    assert.match(
      indexModuleSource,
      /import\s*{\s*fhevmTasks\s*}\s*from\s*"\.\/internal\/tasks\/index\.js";/,
    );
    assert.match(indexModuleSource, /tasks:\s*fhevmTasks,/);
  });

  it("uses hardhatPlugin as default export", async () => {
    const indexModuleSource = await readFile(INDEX_MODULE_PATH, "utf8");

    assert.match(indexModuleSource, /export default hardhatPlugin;/);
  });
});
