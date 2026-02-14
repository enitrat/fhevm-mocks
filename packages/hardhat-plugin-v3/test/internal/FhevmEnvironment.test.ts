import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmEnvironment } from "../../src/internal/FhevmEnvironment.ts";
import { createHardhatRuntimeEnvironment } from "./hook-handlers/fixtures.ts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

describe("FhevmEnvironment", () => {
  it("initializes externalFhevmApi with mock defaults", async () => {
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);

    const fhevmApi = fhevmEnvironment.externalFhevmApi;
    assert.equal(fhevmApi.isMock, true);
    assert.deepEqual(fhevmApi.parseCoprocessorEvents(undefined), []);
    assert.deepEqual(fhevmApi.computeTransactionHCU(undefined), {
      totalCost: 0n,
    });

    await assert.doesNotReject(fhevmApi.initializeCLIApi());
    await assert.doesNotReject(fhevmApi.userDecrypt([], "", "", "", [], "", "", ""));
    await assert.doesNotReject(fhevmApi.publicDecrypt([]));
  });

  it("returns stub debugger values", async () => {
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const debuggerApi = fhevmEnvironment.externalFhevmApi.debugger;

    await assert.doesNotReject(debuggerApi.decryptEbool(1));
    await assert.doesNotReject(debuggerApi.decryptEuint(1));
    await assert.doesNotReject(debuggerApi.decryptEaddress(1));

    assert.equal(await debuggerApi.decryptEbool(1), false);
    assert.equal(await debuggerApi.decryptEuint(1), 0n);
    assert.equal(await debuggerApi.decryptEaddress(1), ZERO_ADDRESS);
  });
});
