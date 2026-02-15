import type { HookContext, NetworkHooks } from "hardhat/types/hooks";
import type {
  ChainType,
  NetworkConnection,
} from "hardhat/types/network";
import type {
  JsonRpcRequest,
  JsonRpcResponse,
  SuccessfulJsonRpcResponse,
} from "hardhat/types/providers";
import { AbiCoder, getBytes } from "ethers";
import { HardhatError } from "@nomicfoundation/hardhat-errors";
import { FhevmHandle } from "@fhevm/mock-utils";

import { relayer } from "@fhevm/mock-utils";
import { HardhatFhevmError } from "../../error.js";
import type { HardhatFhevmRuntimeEnvironment } from "../../types.js";
import constants from "../constants.js";
import { getActiveMockCoprocessor } from "../mock-coprocessor-context.js";
import {
  clearLatestProvider,
  setLatestProvider,
} from "../provider-context.js";
import { fhevmContext } from "./hre.js";
import type { FhevmEnvironmentLike } from "./hre.js";

const ETH_ESTIMATE_GAS_METHOD = "eth_estimateGas" as const;
const ETH_SEND_TRANSACTION_METHOD = "eth_sendTransaction" as const;
const ETH_BLOCK_NUMBER_METHOD = "eth_blockNumber" as const;
const EVM_REVERT_METHOD = "evm_revert" as const;
const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;
const ESTIMATE_GAS_PERCENTAGE = 120n;
const ONE_HUNDRED_PERCENT = 100n;
const METHOD_GET_RELAYER_METADATA = "getRelayerMetadata" as const;

type RelayerMetadataMethod = () => Promise<unknown>;
type HandleEvmRevertMethod = (newBlockNumber: number) => Promise<unknown>;

type RelayerV1UserDecryptPayload = {
  readonly handleContractPairs: readonly {
    readonly handle: string;
    readonly contractAddress: string;
  }[];
  readonly publicKey: string;
  readonly signature: string;
  readonly contractAddresses: readonly string[];
  readonly userAddress: string;
  readonly requestValidity: {
    readonly startTimestamp: string | number;
    readonly durationDays: string | number;
  };
};

type RelayerV1PublicDecryptPayload = {
  readonly ciphertextHandles: readonly string[];
};

type RelayerV1InputProofPayload = relayer.MockRelayerV1InputProofPayload;

type OnRequestNext<ChainTypeT extends ChainType | string> = (
  nextContext: HookContext,
  nextNetworkConnection: NetworkConnection<ChainTypeT>,
  nextJsonRpcRequest: JsonRpcRequest,
) => Promise<JsonRpcResponse>;

type ErrorWithMessage = {
  message: string;
};

function syncLatestProvider<ChainTypeT extends ChainType | string>(
  networkConnection: NetworkConnection<ChainTypeT>,
): void {
  setLatestProvider(networkConnection["provider"]);
}

export default async function networkHookHandlersFactory(): Promise<
  Partial<NetworkHooks>
> {
  return {
    newConnection,
    onRequest,
    closeConnection,
  };
}

const newConnection: NetworkHooks["newConnection"] = async <
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  next: (
    nextContext: HookContext,
  ) => Promise<NetworkConnection<ChainTypeT>>,
): Promise<NetworkConnection<ChainTypeT>> => {
  const networkConnection = await next(context);
  syncLatestProvider(networkConnection);

  return networkConnection;
};

const onRequest: NetworkHooks["onRequest"] = async <
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> => {
  syncLatestProvider(networkConnection);

  switch (jsonRpcRequest.method) {
    case ETH_SEND_TRANSACTION_METHOD:
      return handleEthSendTransactionRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    case EVM_REVERT_METHOD:
      return handleEvmRevertRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    case relayer.RELAYER_METADATA:
      return handleRelayerMetadataRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    case relayer.RELAYER_V1_USER_DECRYPT:
      return handleRelayerV1UserDecryptRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    case relayer.RELAYER_V1_PUBLIC_DECRYPT:
      return handleRelayerV1PublicDecryptRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    case relayer.RELAYER_V1_INPUT_PROOF:
      return handleRelayerV1InputProofRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    case relayer.FHEVM_GET_CLEAR_TEXT:
      return handleFhevmGetClearTextRequest(
        context,
        networkConnection,
        jsonRpcRequest,
        next,
      );
    default:
      break;
  }

  const jsonRpcResponse = await next(context, networkConnection, jsonRpcRequest);

  if (jsonRpcRequest.method !== ETH_ESTIMATE_GAS_METHOD) {
    return jsonRpcResponse;
  }

  return increaseEstimateGasResult(jsonRpcResponse);
};

const closeConnection: NetworkHooks["closeConnection"] = async <
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  next: (
    nextContext: HookContext,
    nextNetworkConnection: NetworkConnection<ChainTypeT>,
  ) => Promise<void>,
): Promise<void> => {
  await next(context, networkConnection);
  clearLatestProvider(networkConnection["provider"]);
};

function increaseEstimateGasResult(
  jsonRpcResponse: JsonRpcResponse,
): JsonRpcResponse {
  if (isSuccessfulJsonRpcResponse(jsonRpcResponse) === false) {
    return jsonRpcResponse;
  }

  const estimatedGas = parseEstimateGasValue(jsonRpcResponse.result);
  if (estimatedGas === undefined) {
    return jsonRpcResponse;
  }

  const increasedGas =
    (estimatedGas * ESTIMATE_GAS_PERCENTAGE) / ONE_HUNDRED_PERCENT;

  return {
    ...jsonRpcResponse,
    result: `0x${increasedGas.toString(16)}`,
  };
}

function isSuccessfulJsonRpcResponse(
  jsonRpcResponse: JsonRpcResponse,
): jsonRpcResponse is SuccessfulJsonRpcResponse {
  return "result" in jsonRpcResponse;
}

function parseEstimateGasValue(estimateGasValue: unknown): bigint | undefined {
  if (typeof estimateGasValue === "bigint") {
    return estimateGasValue;
  }

  if (typeof estimateGasValue === "string" || typeof estimateGasValue === "number") {
    try {
      return BigInt(estimateGasValue);
    } catch {
      return undefined;
    }
  }

  return undefined;
}

async function handleRelayerMetadataRequest<
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  const relayerMetadataMethod = getRelayerMetadataMethodOrUndefined(context);
  if (relayerMetadataMethod === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const result = await relayerMetadataMethod();
  return createSuccessfulResponse(jsonRpcRequest, result);
}

async function handleRelayerV1UserDecryptRequest<
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  const payload = parseRelayerV1UserDecryptPayload(
    getSingleRequestParam(jsonRpcRequest),
  );
  if (payload === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const fhevmApi = getFhevmApiOrUndefined(context);
  if (fhevmApi === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const decryptedResults = await fhevmApi.userDecrypt(
    {
      handles: payload.handleContractPairs,
      privateKey: "",
      publicKey: payload.publicKey,
      signature: payload.signature,
      contractAddresses: [...payload.contractAddresses],
      userAddress: payload.userAddress,
      startTimestamp: payload.requestValidity.startTimestamp,
      durationDays: payload.requestValidity.durationDays,
    },
  );

  const decryptedValues = payload.handleContractPairs.map((pair) => {
    const handle = pair["handle"];
    const decryptedValue = decryptedResults[handle];
    if (decryptedValue === undefined) {
      // Missing decrypted handles are represented as an empty bytes payload.
      return "0x";
    }
    return serializeAsHex(decryptedValue);
  });

  return createSuccessfulResponse(jsonRpcRequest, {
    payload: {
      decrypted_values: decryptedValues,
    },
    signature: ZERO_HASH,
  });
}

async function handleRelayerV1PublicDecryptRequest<
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  const payload = parseRelayerV1PublicDecryptPayload(
    getSingleRequestParam(jsonRpcRequest),
  );
  if (payload === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const fhevmApi = getFhevmApiOrUndefined(context);
  if (fhevmApi === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const decryptedValues = await fhevmApi.publicDecrypt(payload.ciphertextHandles);
  const normalizedDecryptedValues = decryptedValues.map((decryptedValue) =>
    serializeAsHex(decryptedValue),
  );

  return createSuccessfulResponse(jsonRpcRequest, {
    decrypted_value: AbiCoder.defaultAbiCoder().encode(
      ["bytes[]"],
      [normalizedDecryptedValues],
    ),
    signatures: [],
  });
}

async function handleRelayerV1InputProofRequest<
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  const payload = parseRelayerV1InputProofPayload(
    getSingleRequestParam(jsonRpcRequest),
  );
  if (payload === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const activeMockCoprocessor = getActiveMockCoprocessor();
  if (activeMockCoprocessor === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  await assertRelayerInputProofAclAddress(context, payload);

  const contractChainId = parseNonNegativeSafeInteger(
    payload["contractChainId"],
    "RelayerV1InputProofPayload.contractChainId",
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

  return createSuccessfulResponse(jsonRpcRequest, response);
}

async function handleFhevmGetClearTextRequest<
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  const payload = getSingleRequestParam(jsonRpcRequest);
  if (isStringArray(payload) === false) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const activeMockCoprocessor = getActiveMockCoprocessor();
  if (activeMockCoprocessor === undefined) {
    return passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  }

  const normalizedHandles = payload.map((handle) => ensureHexPrefix(handle));
  const clearTextValues = await activeMockCoprocessor.queryHandlesBytes32AsHex(
    normalizedHandles,
  );

  return createSuccessfulResponse(jsonRpcRequest, clearTextValues);
}

function createSuccessfulResponse(
  jsonRpcRequest: JsonRpcRequest,
  result: unknown,
): SuccessfulJsonRpcResponse {
  return {
    jsonrpc: "2.0",
    id: jsonRpcRequest.id,
    result,
  };
}

function getRelayerMetadataMethodOrUndefined(
  context: HookContext,
):
  | RelayerMetadataMethod
  | undefined {
  const runtimeEnvironment: unknown = getFhevmApiOrUndefined(context);
  if (isRecord(runtimeEnvironment) === false) {
    return undefined;
  }

  const method = runtimeEnvironment[METHOD_GET_RELAYER_METADATA];
  if (typeof method !== "function") {
    return undefined;
  }

  return async () => method.call(runtimeEnvironment);
}

function parseRelayerV1InputProofPayload(
  payload: unknown,
): RelayerV1InputProofPayload | undefined {
  try {
    relayer.assertIsMockRelayerV1InputProofPayload(payload);
    return payload;
  } catch {
    return undefined;
  }
}

async function assertRelayerInputProofAclAddress(
  context: HookContext,
  payload: RelayerV1InputProofPayload,
): Promise<void> {
  const relayerMetadataMethod = getRelayerMetadataMethodOrUndefined(context);
  if (relayerMetadataMethod === undefined) {
    return;
  }

  const relayerMetadata = await relayerMetadataMethod();
  if (isRecord(relayerMetadata) === false) {
    return;
  }

  const expectedAclAddress = relayerMetadata["ACLAddress"];
  if (typeof expectedAclAddress !== "string") {
    return;
  }

  const payloadAclAddress = payload["mockData"]["aclContractAddress"];
  if (expectedAclAddress.toLowerCase() === payloadAclAddress.toLowerCase()) {
    return;
  }

  throw new HardhatFhevmError(
    `ACL address mismatch. Expecting ${expectedAclAddress}, got ${payloadAclAddress} instead.`,
  );
}

function getSingleRequestParam(jsonRpcRequest: JsonRpcRequest): unknown {
  const params = jsonRpcRequest.params;
  if (Array.isArray(params) === false) {
    return undefined;
  }

  return params[0];
}

function passthroughRequest<ChainTypeT extends ChainType | string>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  return next(context, networkConnection, jsonRpcRequest);
}

function ensureHexPrefix(value: string): string {
  return value.startsWith("0x") ? value : `0x${value}`;
}

function parseNonNegativeSafeInteger(
  value: unknown,
  label: string,
): number {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }

  if (
    typeof value === "bigint" &&
    value >= 0n &&
    value <= BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    return Number(value);
  }

  if (typeof value === "string") {
    try {
      const bigintValue = BigInt(value);
      if (bigintValue >= 0n && bigintValue <= BigInt(Number.MAX_SAFE_INTEGER)) {
        return Number(bigintValue);
      }
    } catch {
      // Normalized below.
    }
  }

  throw new HardhatFhevmError(
    `Expected ${label} to be a non-negative safe integer, received '${String(value)}'`,
  );
}

async function handleEthSendTransactionRequest<
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  try {
    return await passthroughRequest(
      context,
      networkConnection,
      jsonRpcRequest,
      next,
    );
  } catch (error) {
    await mutateEthSendTransactionErrorMessage(context, error);
    throw error;
  }
}

async function mutateEthSendTransactionErrorMessage(
  context: HookContext,
  error: unknown,
): Promise<void> {
  if (isErrorWithMessage(error) === false) {
    return;
  }

  const fhevmApi = getFhevmApiOrUndefined(context);
  if (fhevmApi === undefined) {
    return;
  }

  let parsedError: unknown;
  try {
    parsedError = await fhevmApi.tryParseFhevmError(error);
  } catch {
    return;
  }

  const parsedErrorMessage = extractParsedErrorMessage(parsedError);
  if (parsedErrorMessage === undefined) {
    return;
  }

  error["message"] = parsedErrorMessage;
}

async function handleEvmRevertRequest<ChainTypeT extends ChainType | string>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: OnRequestNext<ChainTypeT>,
): Promise<JsonRpcResponse> {
  const jsonRpcResponse = await passthroughRequest(
    context,
    networkConnection,
    jsonRpcRequest,
    next,
  );

  const handleEvmRevertMethod = getHandleEvmRevertMethodOrUndefined(context);
  if (handleEvmRevertMethod === undefined) {
    return jsonRpcResponse;
  }

  const blockNumber = await queryCurrentBlockNumber(
    context,
    networkConnection,
    jsonRpcRequest.id,
    next,
  );
  if (blockNumber === undefined) {
    return jsonRpcResponse;
  }

  await handleEvmRevertMethod(blockNumber);
  return jsonRpcResponse;
}

function isErrorWithMessage(value: unknown): value is ErrorWithMessage {
  return (
    typeof value === "object" &&
    value !== null &&
    "message" in value &&
    typeof value["message"] === "string"
  );
}

function extractParsedErrorMessage(parsedError: unknown): string | undefined {
  if (isRecord(parsedError) === false) {
    return undefined;
  }

  const shortMessage = parsedError["shortMessage"];
  if (typeof shortMessage === "string" && shortMessage.length > 0) {
    return shortMessage;
  }

  const message = parsedError["message"];
  if (typeof message === "string" && message.length > 0) {
    return message;
  }

  const type = parsedError["type"];
  const name = parsedError["name"];
  if (typeof type === "string" && typeof name === "string") {
    return `FHEVM ${type} error '${name}'`;
  }

  return undefined;
}

function getFhevmApiOrUndefined(
  _context: HookContext,
): HardhatFhevmRuntimeEnvironment | undefined {
  const fhevmEnvironment = getFhevmEnvironmentOrUndefined();
  if (fhevmEnvironment === undefined) {
    return undefined;
  }

  return fhevmEnvironment["externalFhevmApi"];
}

function getFhevmEnvironmentOrUndefined(): FhevmEnvironmentLike | undefined {
  try {
    return fhevmContext["get"]();
  } catch (error) {
    if (
      HardhatError.isHardhatError(
        error,
        HardhatError.ERRORS.CORE.INTERNAL.ASSERTION_ERROR,
      )
    ) {
      return undefined;
    }

    throw error;
  }
}

function getHandleEvmRevertMethodOrUndefined(
  _context: HookContext,
):
  | HandleEvmRevertMethod
  | undefined {
  const fhevmEnvironment = getFhevmEnvironmentOrUndefined();
  if (fhevmEnvironment === undefined) {
    return undefined;
  }

  const handleEvmRevert = fhevmEnvironment["handleEvmRevert"];
  if (typeof handleEvmRevert !== "function") {
    return undefined;
  }

  return async (newBlockNumber) =>
    handleEvmRevert.call(fhevmEnvironment, newBlockNumber);
}

async function queryCurrentBlockNumber<ChainTypeT extends ChainType | string>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  requestId: JsonRpcRequest["id"],
  next: OnRequestNext<ChainTypeT>,
): Promise<number | undefined> {
  const response = await next(context, networkConnection, {
    jsonrpc: "2.0",
    id: requestId,
    method: ETH_BLOCK_NUMBER_METHOD,
    params: [],
  });

  if (isSuccessfulJsonRpcResponse(response) === false) {
    return undefined;
  }

  return parseBlockNumber(response.result);
}

function parseBlockNumber(value: unknown): number | undefined {
  if (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  ) {
    return value;
  }

  if (
    typeof value === "bigint" &&
    value >= 0n &&
    value <= BigInt(Number.MAX_SAFE_INTEGER)
  ) {
    return Number(value);
  }

  if (typeof value === "string") {
    const parsedValue = value.startsWith("0x")
      ? Number.parseInt(value, 16)
      : Number.parseInt(value, 10);

    if (Number.isSafeInteger(parsedValue) && parsedValue >= 0) {
      return parsedValue;
    }
  }

  return undefined;
}

function parseRelayerV1UserDecryptPayload(
  payload: unknown,
): RelayerV1UserDecryptPayload | undefined {
  if (isRecord(payload) === false) {
    return undefined;
  }

  const handleContractPairs = payload["handleContractPairs"];
  const publicKey = payload["publicKey"];
  const signature = payload["signature"];
  const contractAddresses = payload["contractAddresses"];
  const userAddress = payload["userAddress"];
  const requestValidity = payload["requestValidity"];

  if (
    isHandleContractPairs(handleContractPairs) === false ||
    typeof publicKey !== "string" ||
    typeof signature !== "string" ||
    isStringArray(contractAddresses) === false ||
    typeof userAddress !== "string" ||
    isRequestValidity(requestValidity) === false
  ) {
    return undefined;
  }

  return {
    handleContractPairs,
    publicKey,
    signature,
    contractAddresses,
    userAddress,
    requestValidity,
  };
}

function parseRelayerV1PublicDecryptPayload(
  payload: unknown,
): RelayerV1PublicDecryptPayload | undefined {
  if (isRecord(payload) === false) {
    return undefined;
  }

  const ciphertextHandles = payload["ciphertextHandles"];
  if (isStringArray(ciphertextHandles) === false) {
    return undefined;
  }

  return {
    ciphertextHandles,
  };
}

function isHandleContractPairs(
  handleContractPairs: unknown,
): handleContractPairs is RelayerV1UserDecryptPayload["handleContractPairs"] {
  if (Array.isArray(handleContractPairs) === false) {
    return false;
  }

  return handleContractPairs.every((pair) => {
    if (isRecord(pair) === false) {
      return false;
    }

    return (
      typeof pair["handle"] === "string" &&
      typeof pair["contractAddress"] === "string"
    );
  });
}

function isRequestValidity(
  requestValidity: unknown,
): requestValidity is RelayerV1UserDecryptPayload["requestValidity"] {
  if (isRecord(requestValidity) === false) {
    return false;
  }

  const startTimestamp = requestValidity["startTimestamp"];
  const durationDays = requestValidity["durationDays"];

  return (
    (typeof startTimestamp === "string" ||
      typeof startTimestamp === "number") &&
    (typeof durationDays === "string" || typeof durationDays === "number")
  );
}

function isStringArray(value: unknown): value is readonly string[] {
  return (
    Array.isArray(value) &&
    value.every((entry) => typeof entry === "string")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray(value) === false
  );
}

function serializeAsHex(value: unknown): string {
  if (typeof value === "boolean") {
    return value ? "0x01" : "0x00";
  }

  if (typeof value === "bigint") {
    if (value < 0n) {
      return "0x";
    }
    return ensureEvenLengthHex(`0x${value.toString(16)}`);
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0
  ) {
    return ensureEvenLengthHex(`0x${BigInt(value).toString(16)}`);
  }

  if (typeof value === "string") {
    if (value.startsWith("0x")) {
      return ensureEvenLengthHex(value);
    }

    return ensureEvenLengthHex(`0x${Buffer.from(value).toString("hex")}`);
  }

  return "0x";
}

function ensureEvenLengthHex(value: string): string {
  const hexWithoutPrefix = value.startsWith("0x") ? value.slice(2) : value;
  if (hexWithoutPrefix.length === 0) {
    return "0x";
  }

  return hexWithoutPrefix.length % 2 === 0
    ? `0x${hexWithoutPrefix}`
    : `0x0${hexWithoutPrefix}`;
}
