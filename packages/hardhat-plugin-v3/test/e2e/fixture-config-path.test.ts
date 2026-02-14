import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { basename } from "node:path";
import { describe, it } from "node:test";

import { getE2EFixtureConfigPath } from "./fixture-config-path.ts";

describe("e2e fixture config path", () => {
  it("returns the fixture hardhat config path", async () => {
    const fixtureConfigPath = getE2EFixtureConfigPath();

    assert.equal(basename(fixtureConfigPath), "hardhat.config.ts");
    await access(fixtureConfigPath);
  });

  it("points to a fixture config that loads the fhevm plugin", async () => {
    const fixtureConfigPath = getE2EFixtureConfigPath();
    const fixtureConfigSource = await readFile(fixtureConfigPath, "utf8");

    assert.match(
      fixtureConfigSource,
      /import fhevmHardhatPlugin from "\.\.\/\.\.\/\.\.\/src\/index\.js";/,
    );
    assert.match(
      fixtureConfigSource,
      /plugins:\s*\[\s*fhevmHardhatPlugin\s*],/,
    );
  });
});
