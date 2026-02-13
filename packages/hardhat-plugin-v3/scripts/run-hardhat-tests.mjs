import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);
const projectRoot = path.resolve(__dirname, "..");
const hardhatMockEngineTestsDir = path.join(projectRoot, "test", "hardhat-mock-engine");
const hardhatBinary = process.platform === "win32" ? "npx.cmd" : "npx";
const testFileExtensions = new Set([".js", ".cjs", ".mjs", ".ts", ".cts", ".mts"]);

function collectTestFiles(rootDir) {
  const foundFiles = [];
  const queue = [rootDir];

  while (queue.length > 0) {
    const currentDir = queue.pop();
    if (currentDir === undefined) {
      continue;
    }

    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        queue.push(fullPath);
        continue;
      }

      const ext = path.extname(entry.name);
      if (entry.isFile() && testFileExtensions.has(ext)) {
        foundFiles.push(fullPath);
      }
    }
  }

  foundFiles.sort((a, b) => a.localeCompare(b));
  return foundFiles.map((testFilePath) => path.relative(projectRoot, testFilePath).split(path.sep).join("/"));
}

function runHardhat(args) {
  const commandArgs = ["hardhat", ...args];
  const result = spawnSync(hardhatBinary, commandArgs, {
    cwd: projectRoot,
    env: process.env,
    encoding: "utf8",
    stdio: "pipe",
  });

  if (result.stdout.length > 0) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr.length > 0) {
    process.stderr.write(result.stderr);
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  return `${result.stdout}\n${result.stderr}`;
}

if (!fs.existsSync(hardhatMockEngineTestsDir)) {
  throw new Error(`Missing hardhat integration test directory: ${hardhatMockEngineTestsDir}`);
}

try {
  require.resolve("@nomicfoundation/hardhat-mocha/package.json");
} catch {
  throw new Error(
    "Missing '@nomicfoundation/hardhat-mocha'. Run 'npm install' in packages/hardhat-plugin-v3 before running test:hardhat.",
  );
}

const testFiles = collectTestFiles(hardhatMockEngineTestsDir);
if (testFiles.length === 0) {
  throw new Error("No JavaScript/TypeScript test files discovered in test/hardhat-mock-engine.");
}

runHardhat(["test", "solidity"]);
const mochaOutput = runHardhat(["test", "mocha", ...testFiles]);
const passingMatches = Array.from(mochaOutput.matchAll(/\b(\d+)\s+passing\b/g));
const totalPassing = passingMatches.reduce((sum, match) => sum + Number.parseInt(match[1], 10), 0);
if (totalPassing === 0) {
  throw new Error("Hardhat mocha runner reported zero passing tests.");
}
