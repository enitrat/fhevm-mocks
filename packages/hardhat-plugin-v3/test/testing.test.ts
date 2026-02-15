import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { afterEach, describe, it } from "node:test";

import {
  clearActiveMockCoprocessor,
  getActiveMockCoprocessor,
  setActiveMockCoprocessor,
} from "../src/testing.ts";

const UNIT_TEST_TIMEOUT_MS = 10_000 as const;
const PACKAGE_JSON_PATH = new URL("../package.json", import.meta.url);

type JsonObject = Record<string, unknown>;

function isRecord(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null;
}

function assertIsRecord(
  value: unknown,
  errorMessage: string,
): asserts value is JsonObject {
  if (isRecord(value) === false) {
    throw new Error(errorMessage);
  }
}

describe("testing public api", () => {
  afterEach(() => {
    clearActiveMockCoprocessor();
  });

  it(
    "stores and returns the active mock coprocessor",
    { timeout: UNIT_TEST_TIMEOUT_MS },
    () => {
      const mockCoprocessor: Exclude<
        Parameters<typeof setActiveMockCoprocessor>[0],
        undefined
      > = Object.create(null);

      setActiveMockCoprocessor(mockCoprocessor);

      assert.equal(getActiveMockCoprocessor(), mockCoprocessor);
    },
  );

  it(
    "clears the active mock coprocessor",
    { timeout: UNIT_TEST_TIMEOUT_MS },
    () => {
      const mockCoprocessor: Exclude<
        Parameters<typeof setActiveMockCoprocessor>[0],
        undefined
      > = Object.create(null);

      setActiveMockCoprocessor(mockCoprocessor);
      clearActiveMockCoprocessor();

      assert.equal(getActiveMockCoprocessor(), undefined);
    },
  );

  it(
    "exports testing helpers from the source module",
    { timeout: UNIT_TEST_TIMEOUT_MS },
    async () => {
      const testingModule = await import("../src/testing.ts");

      assert.equal(
        typeof testingModule["setActiveMockCoprocessor"],
        "function",
      );
      assert.equal(
        typeof testingModule["getActiveMockCoprocessor"],
        "function",
      );
      assert.equal(
        typeof testingModule["clearActiveMockCoprocessor"],
        "function",
      );
    },
  );

  it(
    "declares the ./testing export map entry",
    { timeout: UNIT_TEST_TIMEOUT_MS },
    async () => {
      const packageJsonSource = await readFile(PACKAGE_JSON_PATH, "utf8");
      const packageJsonCandidate = JSON.parse(packageJsonSource) as unknown;

      assertIsRecord(packageJsonCandidate, "Expected package.json to be an object");
      const packageJson = packageJsonCandidate;

      const exportsValue = packageJson["exports"];
      assertIsRecord(exportsValue, "Expected package exports object");

      const testingExportEntryCandidate = exportsValue["./testing"];
      assertIsRecord(
        testingExportEntryCandidate,
        "Expected ./testing export map entry",
      );

      const typesExportPath = testingExportEntryCandidate["types"];
      assert.equal(typeof typesExportPath, "string");
      assert.equal(typesExportPath, "./dist/testing.d.ts");

      const defaultExportPath = testingExportEntryCandidate["default"];
      assert.equal(typeof defaultExportPath, "string");
      assert.equal(defaultExportPath, "./dist/testing.js");
    },
  );
});
