import { FhevmHandle, relayer } from "@fhevm/mock-utils";
import type { MockCoprocessor } from "@fhevm/mock-utils";
import { getBytes } from "ethers";

import { HardhatFhevmError } from "../error.js";
import constants from "./constants.js";
import { parseNonNegativeSafeInteger } from "./type-guards.js";

type CoprocessorSignaturesResponse = Awaited<
  ReturnType<MockCoprocessor["computeCoprocessorSignatures"]>
>;

type ComputeAndPersistInputProofOptions = {
  readonly chainIdLabel: string;
};

export async function computeAndPersistInputProof(
  activeMockCoprocessor: MockCoprocessor,
  payload: relayer.MockRelayerV1InputProofPayload,
  options: ComputeAndPersistInputProofOptions,
): Promise<CoprocessorSignaturesResponse> {
  const contractChainId = parseNonNegativeSafeInteger(
    payload["contractChainId"],
    options["chainIdLabel"],
  );

  const handlesBytes32List = FhevmHandle.computeHandles(
    getBytes(payload["ciphertextWithInputVerification"]),
    payload["mockData"]["fhevmTypes"],
    payload["mockData"]["aclContractAddress"],
    contractChainId,
    constants.FHEVM_HANDLE_VERSION,
  );

  const response = await activeMockCoprocessor.computeCoprocessorSignatures(
    handlesBytes32List,
    contractChainId,
    payload["contractAddress"],
    payload["userAddress"],
    payload["extraData"],
  );

  await persistRelayerInputProofHandles(
    activeMockCoprocessor,
    payload,
    response,
  );

  return response;
}

async function persistRelayerInputProofHandles(
  activeMockCoprocessor: MockCoprocessor,
  payload: relayer.MockRelayerV1InputProofPayload,
  response: CoprocessorSignaturesResponse,
): Promise<void> {
  for (let index = 0; index < response["handles"].length; index += 1) {
    const handle = response["handles"][index];
    const clearTextValue = payload["mockData"]["clearTextValuesBigIntHex"][index];
    const metadata = payload["mockData"]["metadatas"][index];

    if (
      handle === undefined ||
      clearTextValue === undefined ||
      metadata === undefined
    ) {
      throw new HardhatFhevmError(
        `Expected relayer input-proof response data at index ${index}`,
      );
    }

    await activeMockCoprocessor.insertHandleBytes32(
      ensureHexPrefix(handle),
      clearTextValue,
      metadata,
    );
  }
}

function ensureHexPrefix(value: string): string {
  return value.startsWith("0x") ? value : `0x${value}`;
}
