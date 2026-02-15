import { rmSync } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { after, afterEach } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { createHardhatRuntimeEnvironment, importUserConfig } from "hardhat/hre";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";

import { clearActiveMockCoprocessor } from "../../src/testing.ts";
import { getE2EFixtureConfigPath } from "./fixture-config-path.ts";
import { isRecord } from "../../src/internal/type-guards.ts";

let compileQueue: Promise<void> = Promise.resolve();
const activeCompileLockDirectories = new Set<string>();
const COMPILE_LOCK_DIRECTORY_NAME = ".compile-e2e-lock" as const;
const COMPILE_LOCK_RETRY_DELAY_MS = 25 as const;
const COMPILE_LOCK_ACQUIRE_TIMEOUT_MS = 30_000 as const;
const COMPILE_LOCK_STALE_DURATION_MS = 60_000 as const;
let hasRegisteredCompileLockExitCleanup = false;
let cachedFixtureRuntimeEnvironmentPromise:
  | Promise<HardhatRuntimeEnvironment>
  | undefined;

afterEach(() => {
  clearActiveMockCoprocessor();
});

after(() => {
  clearActiveMockCoprocessor();
});

function getNodeErrorCode(error: unknown): string | undefined {
  if (isRecord(error) === false) {
    return undefined;
  }

  const errorCode = error["code"];

  return typeof errorCode === "string" ? errorCode : undefined;
}

function cleanupCompileLockDirectoriesOnExit(): void {
  for (const compileLockDirectoryPath of activeCompileLockDirectories) {
    rmSync(compileLockDirectoryPath, {
      recursive: true,
      force: true,
    });
  }

  activeCompileLockDirectories.clear();
}

function registerCompileLockExitCleanup(): void {
  if (hasRegisteredCompileLockExitCleanup === true) {
    return;
  }

  hasRegisteredCompileLockExitCleanup = true;
  process.once("exit", cleanupCompileLockDirectoriesOnExit);
}

async function removeCompileLockDirectoryIfStale(
  compileLockDirectoryPath: string,
): Promise<void> {
  let staleDurationMs: number;

  try {
    const compileLockStats = await stat(compileLockDirectoryPath);
    staleDurationMs = Date.now() - compileLockStats.mtimeMs;
  } catch (error: unknown) {
    if (getNodeErrorCode(error) === "ENOENT") {
      return;
    }

    throw error;
  }

  if (staleDurationMs <= COMPILE_LOCK_STALE_DURATION_MS) {
    return;
  }

  await rm(compileLockDirectoryPath, {
    recursive: true,
    force: true,
  });
}

function getCompileLockDirectoryPath(fixtureProjectRoot: string): string {
  return join(fixtureProjectRoot, "..", COMPILE_LOCK_DIRECTORY_NAME);
}

async function acquireCompileLock(fixtureProjectRoot: string): Promise<() => Promise<void>> {
  registerCompileLockExitCleanup();

  const compileLockDirectoryPath = getCompileLockDirectoryPath(fixtureProjectRoot);
  const acquireLockStartTimeMs = Date.now();

  for (;;) {
    try {
      await mkdir(compileLockDirectoryPath);
      activeCompileLockDirectories.add(compileLockDirectoryPath);
      break;
    } catch (error: unknown) {
      if (getNodeErrorCode(error) !== "EEXIST") {
        throw error;
      }

      await removeCompileLockDirectoryIfStale(compileLockDirectoryPath);

      if (
        Date.now() - acquireLockStartTimeMs >=
        COMPILE_LOCK_ACQUIRE_TIMEOUT_MS
      ) {
        throw new Error(
          `Timed out acquiring compile lock after ${COMPILE_LOCK_ACQUIRE_TIMEOUT_MS}ms: ${compileLockDirectoryPath}`,
        );
      }

      await delay(COMPILE_LOCK_RETRY_DELAY_MS);
    }
  }

  return async () => {
    try {
      await rm(compileLockDirectoryPath, {
        recursive: true,
        force: true,
      });
    } finally {
      activeCompileLockDirectories.delete(compileLockDirectoryPath);
    }
  };
}

/**
 * Builds a runtime environment from the E2E fixture project configuration.
 */
export async function createE2EFixtureHardhatRuntimeEnvironment(): Promise<HardhatRuntimeEnvironment> {
  const fixtureConfigPath = getE2EFixtureConfigPath();
  const fixtureProjectRoot = dirname(fixtureConfigPath);
  const fixtureUserConfig = await importUserConfig(fixtureConfigPath);

  return createHardhatRuntimeEnvironment(
    fixtureUserConfig,
    {
      config: fixtureConfigPath,
    },
    fixtureProjectRoot,
  );
}

/**
 * Serializes fixture-project compilation to avoid Hardhat cache races when the
 * Node test runner executes E2E files in parallel.
 */
export async function compileE2EFixtureProject(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
): Promise<void> {
  const fixtureProjectRoot = dirname(getE2EFixtureConfigPath());
  const releaseCompileLock = await acquireCompileLock(fixtureProjectRoot);
  const compileTask = hardhatRuntimeEnvironment["tasks"].getTask("compile");

  try {
    const currentCompile = compileQueue.then(async () => {
      await compileTask.run();
    });

    compileQueue = currentCompile.catch(() => {});
    await currentCompile;
  } finally {
    await releaseCompileLock();
  }
}

export type E2EFixtureNetworkConnection = Awaited<
  ReturnType<HardhatRuntimeEnvironment["network"]["connect"]>
>;

async function getCachedCompiledFixtureRuntimeEnvironment(): Promise<HardhatRuntimeEnvironment> {
  if (cachedFixtureRuntimeEnvironmentPromise === undefined) {
    cachedFixtureRuntimeEnvironmentPromise = (async () => {
      const hardhatRuntimeEnvironment =
        await createE2EFixtureHardhatRuntimeEnvironment();
      await compileE2EFixtureProject(hardhatRuntimeEnvironment);
      return hardhatRuntimeEnvironment;
    })().catch((error: unknown) => {
      cachedFixtureRuntimeEnvironmentPromise = undefined;
      throw error;
    });
  }

  return cachedFixtureRuntimeEnvironmentPromise;
}

/**
 * Reuses a cached fixture runtime + compilation, opens a network connection
 * for the callback, and guarantees the connection is closed afterwards.
 */
export async function withE2EFixtureNetworkConnection<Result>(
  run: (params: {
    readonly hardhatRuntimeEnvironment: HardhatRuntimeEnvironment;
    readonly networkConnection: E2EFixtureNetworkConnection;
  }) => Promise<Result>,
): Promise<Result> {
  const hardhatRuntimeEnvironment =
    await getCachedCompiledFixtureRuntimeEnvironment();

  const networkConnection = await hardhatRuntimeEnvironment["network"].connect();

  try {
    return await run({
      hardhatRuntimeEnvironment,
      networkConnection,
    });
  } finally {
    await networkConnection.close();
  }
}
