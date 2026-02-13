import type { HookContext, NetworkHooks } from "hardhat/types/hooks";
import type {
  ChainType,
  NetworkConnection,
} from "hardhat/types/network";
import type {
  JsonRpcRequest,
  JsonRpcResponse,
} from "hardhat/types/providers";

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
): Promise<JsonRpcResponse> =>
  next(context, networkConnection, jsonRpcRequest);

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
