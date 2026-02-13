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

const ETH_ESTIMATE_GAS_METHOD = "eth_estimateGas" as const;
const ESTIMATE_GAS_PERCENTAGE = 120n;
const ONE_HUNDRED_PERCENT = 100n;

export default async function networkHookHandlersFactory(): Promise<
  Partial<NetworkHooks>
> {
  return {
    newConnection,
    onRequest,
    closeConnection,
  };
}

export const newConnection: NetworkHooks["newConnection"] = async <
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  next: (
    nextContext: HookContext,
  ) => Promise<NetworkConnection<ChainTypeT>>,
): Promise<NetworkConnection<ChainTypeT>> => next(context);

export const onRequest: NetworkHooks["onRequest"] = async <
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  jsonRpcRequest: JsonRpcRequest,
  next: (
    nextContext: HookContext,
    nextNetworkConnection: NetworkConnection<ChainTypeT>,
    nextJsonRpcRequest: JsonRpcRequest,
  ) => Promise<JsonRpcResponse>,
): Promise<JsonRpcResponse> => {
  const jsonRpcResponse = await next(context, networkConnection, jsonRpcRequest);

  if (jsonRpcRequest.method !== ETH_ESTIMATE_GAS_METHOD) {
    return jsonRpcResponse;
  }

  return increaseEstimateGasResult(jsonRpcResponse);
};

export const closeConnection: NetworkHooks["closeConnection"] = async <
  ChainTypeT extends ChainType | string,
>(
  context: HookContext,
  networkConnection: NetworkConnection<ChainTypeT>,
  next: (
    nextContext: HookContext,
    nextNetworkConnection: NetworkConnection<ChainTypeT>,
  ) => Promise<void>,
): Promise<void> => next(context, networkConnection);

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
