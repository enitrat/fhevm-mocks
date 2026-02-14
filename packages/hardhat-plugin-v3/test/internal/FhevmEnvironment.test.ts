import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FhevmType } from "@fhevm/mock-utils";
import { FhevmEnvironment } from "../../src/internal/FhevmEnvironment.ts";
import { setActiveMockCoprocessor } from "../../src/internal/mock-coprocessor-context.ts";
import { createHardhatRuntimeEnvironment } from "./hook-handlers/fixtures.ts";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000";

type EncryptedInputBuilder = {
  readonly add8: (value: unknown) => void;
  readonly add16: (value: unknown) => void;
  readonly add32: (value: unknown) => void;
  readonly add64: (value: unknown) => void;
  readonly add128: (value: unknown) => void;
  readonly add256: (value: unknown) => void;
  readonly addBool: (value: unknown) => void;
  readonly addAddress: (value: unknown) => void;
  readonly encrypt: () => Promise<{
    readonly handles: readonly string[];
    readonly inputProof: string;
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertEncryptedInputBuilder(value: unknown): asserts value is EncryptedInputBuilder {
  if (isRecord(value) === false) {
    throw new Error("Expected encrypted input builder object");
  }

  const add8 = value["add8"];
  const add16 = value["add16"];
  const add32 = value["add32"];
  const add64 = value["add64"];
  const add128 = value["add128"];
  const add256 = value["add256"];
  const addBool = value["addBool"];
  const addAddress = value["addAddress"];
  const encrypt = value["encrypt"];

  if (
    typeof add8 !== "function" ||
    typeof add16 !== "function" ||
    typeof add32 !== "function" ||
    typeof add64 !== "function" ||
    typeof add128 !== "function" ||
    typeof add256 !== "function" ||
    typeof addBool !== "function" ||
    typeof addAddress !== "function" ||
    typeof encrypt !== "function"
  ) {
    throw new Error("Expected encrypted input builder methods");
  }
}

describe("FhevmEnvironment", () => {
  it("initializes externalFhevmApi with mock defaults", async () => {
    setActiveMockCoprocessor(undefined);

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
    await assert.doesNotReject(fhevmApi.assertCoprocessorInitialized(ZERO_ADDRESS));
    await assert.doesNotReject(fhevmApi.getCoprocessorConfig(ZERO_ADDRESS));
    await assert.doesNotReject(fhevmApi.getRelayerMetadata());
    await assert.doesNotReject(fhevmApi.tryParseFhevmError(new Error("test")));
    await assert.doesNotReject(
      fhevmApi.userDecryptEbool(ZERO_ADDRESS, ZERO_ADDRESS, {}),
    );
    await assert.doesNotReject(fhevmApi.publicDecryptEbool(ZERO_ADDRESS));
    await assert.rejects(
      fhevmApi.publicDecryptEuint(FhevmType.euint8, ZERO_ADDRESS),
      /Invalid encrypted handle/,
    );
    await assert.rejects(
      fhevmApi.userDecryptEuint(FhevmType.euint8, ZERO_ADDRESS, ZERO_ADDRESS, {}),
      /Unable to access a network provider|No decrypted value found/,
    );
    await assert.doesNotReject(
      fhevmApi.userDecryptEaddress(ZERO_ADDRESS, ZERO_ADDRESS, {}),
    );
    await assert.doesNotReject(fhevmApi.publicDecryptEaddress(ZERO_ADDRESS));
  });

  it("returns stub debugger values", async () => {
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const debuggerApi = fhevmEnvironment.externalFhevmApi.debugger;

    await assert.doesNotReject(
      debuggerApi.createDecryptionSignatures([ZERO_ADDRESS], [1n]),
    );
    await assert.doesNotReject(debuggerApi.decryptEbool(1));
    await assert.doesNotReject(debuggerApi.decryptEuint(FhevmType.euint8, 1));
    await assert.doesNotReject(debuggerApi.decryptEaddress(1));

    assert.equal(typeof debuggerApi.createHandleCoder(), "object");
    assert.equal(await debuggerApi.decryptEbool(1), false);
    assert.equal(await debuggerApi.decryptEuint(FhevmType.euint8, 1), 0n);
    assert.equal(await debuggerApi.decryptEaddress(1), ZERO_ADDRESS);
  });

  it("creates encrypted input builder with add methods and zeroed encrypt output", async () => {
    const hardhatRuntimeEnvironment = createHardhatRuntimeEnvironment();
    const fhevmEnvironment = new FhevmEnvironment(hardhatRuntimeEnvironment);
    const fhevmApi = fhevmEnvironment.externalFhevmApi;

    const encryptedInputBuilder = fhevmApi.createEncryptedInput(
      ZERO_ADDRESS,
      ZERO_ADDRESS,
    );
    assertEncryptedInputBuilder(encryptedInputBuilder);

    encryptedInputBuilder.add8(1n);
    encryptedInputBuilder.add16(2n);
    encryptedInputBuilder.add32(3n);
    encryptedInputBuilder.add64(4n);
    encryptedInputBuilder.add128(5n);
    encryptedInputBuilder.add256(6n);
    encryptedInputBuilder.addBool(true);
    encryptedInputBuilder.addAddress(ZERO_ADDRESS);

    const encryptedInput = await encryptedInputBuilder.encrypt();
    assert.equal(encryptedInput["handles"].length, 8);
    assert.deepEqual(encryptedInput["handles"], [
      ZERO_HASH,
      ZERO_HASH,
      ZERO_HASH,
      ZERO_HASH,
      ZERO_HASH,
      ZERO_HASH,
      ZERO_HASH,
      ZERO_HASH,
    ]);
    assert.equal(encryptedInput["inputProof"], ZERO_HASH);
  });
});
