import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { HookContext, NetworkHooks } from "hardhat/types/hooks";
import type {
  ChainType,
  NetworkConnection,
} from "hardhat/types/network";
import type {
  JsonRpcRequest,
  JsonRpcResponse,
} from "hardhat/types/providers";
import { createHookContext } from "./fixtures.ts";

import networkHookHandlersFactory from "../../../src/internal/hook-handlers/network.ts";

describe("network hook handlers", () => {
  it("returns newConnection, onRequest, and closeConnection handlers", async () => {
    const hookHandlers = await networkHookHandlersFactory();

    assert.deepEqual(Object.keys(hookHandlers), [
      "newConnection",
      "onRequest",
      "closeConnection",
    ]);
    assert.equal(typeof hookHandlers.newConnection, "function");
    assert.equal(typeof hookHandlers.onRequest, "function");
    assert.equal(typeof hookHandlers.closeConnection, "function");
  });

  it("forwards newConnection context and returns next connection", async () => {
    const { newConnection } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const expectedConnection = createNetworkConnection<"generic">();
    let nextInvocationCount = 0;
    let forwardedContext: HookContext | undefined;

    const actualConnection = await newConnection(
      hookContext,
      async (nextContext): Promise<NetworkConnection<"generic">> => {
        nextInvocationCount += 1;
        forwardedContext = nextContext;
        return expectedConnection;
      },
    );

    assert.equal(nextInvocationCount, 1);
    assert.equal(forwardedContext, hookContext);
    assert.equal(actualConnection, expectedConnection);
  });

  it("propagates newConnection errors from next handler", async () => {
    const { newConnection } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const expectedError = new Error("newConnection failed");

    await assert.rejects(
      newConnection(
        hookContext,
        async (): Promise<NetworkConnection<"generic">> => {
          throw expectedError;
        },
      ),
      (error: unknown): boolean => {
        assert.equal(error, expectedError);
        return true;
      },
    );
  });

  it("forwards onRequest arguments and returns next response", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest();
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: "0x1",
    };
    let nextInvocationCount = 0;
    let forwardedContext: HookContext | undefined;
    let forwardedNetworkConnection: NetworkConnection<"generic"> | undefined;
    let forwardedJsonRpcRequest: JsonRpcRequest | undefined;

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (
        nextContext,
        nextNetworkConnection,
        nextJsonRpcRequest,
      ): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        forwardedContext = nextContext;
        forwardedNetworkConnection = nextNetworkConnection;
        forwardedJsonRpcRequest = nextJsonRpcRequest;

        return expectedResponse;
      },
    );

    assert.equal(nextInvocationCount, 1);
    assert.equal(forwardedContext, hookContext);
    assert.equal(forwardedNetworkConnection, networkConnection);
    assert.equal(forwardedJsonRpcRequest, jsonRpcRequest);
    assert.equal(actualResponse, expectedResponse);
  });

  it("increases eth_estimateGas response result by 120%", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const nextResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: "0x64",
    };
    let forwardedContext: HookContext | undefined;
    let forwardedNetworkConnection: NetworkConnection<"generic"> | undefined;
    let forwardedJsonRpcRequest: JsonRpcRequest | undefined;

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (
        nextContext,
        nextNetworkConnection,
        nextJsonRpcRequest,
      ): Promise<JsonRpcResponse> => {
        forwardedContext = nextContext;
        forwardedNetworkConnection = nextNetworkConnection;
        forwardedJsonRpcRequest = nextJsonRpcRequest;
        return nextResponse;
      },
    );

    assert.equal(forwardedContext, hookContext);
    assert.equal(forwardedNetworkConnection, networkConnection);
    assert.equal(forwardedJsonRpcRequest, jsonRpcRequest);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: "0x78",
    });
  });

  it("increases bigint eth_estimateGas result by 120%", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const nextResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: 64n,
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => nextResponse,
    );

    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: "0x4c",
    });
  });

  it("increases number eth_estimateGas result by 120%", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const nextResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: 64,
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => nextResponse,
    );

    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: "0x4c",
    });
  });

  it("passes through eth_estimateGas response with invalid string result", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: "not a gas value",
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => expectedResponse,
    );

    assert.equal(actualResponse, expectedResponse);
  });

  it("passes through eth_estimateGas response with null result", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: null,
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => expectedResponse,
    );

    assert.equal(actualResponse, expectedResponse);
  });

  it("passes through eth_estimateGas response with undefined result", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: undefined,
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => expectedResponse,
    );

    assert.equal(actualResponse, expectedResponse);
  });

  it("passes through eth_estimateGas response with object result", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        gas: "0x64",
      },
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => expectedResponse,
    );

    assert.equal(actualResponse, expectedResponse);
  });

  it("passes through eth_estimateGas error responses", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest("eth_estimateGas");
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      error: {
        code: -32000,
        message: "execution reverted",
      },
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => expectedResponse,
    );

    assert.equal(actualResponse, expectedResponse);
  });

  it("forwards closeConnection arguments to next handler", async () => {
    const { closeConnection } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    let nextInvocationCount = 0;
    let forwardedContext: HookContext | undefined;
    let forwardedNetworkConnection: NetworkConnection<"generic"> | undefined;

    await closeConnection(
      hookContext,
      networkConnection,
      async (nextContext, nextNetworkConnection): Promise<void> => {
        nextInvocationCount += 1;
        forwardedContext = nextContext;
        forwardedNetworkConnection = nextNetworkConnection;
      },
    );

    assert.equal(nextInvocationCount, 1);
    assert.equal(forwardedContext, hookContext);
    assert.equal(forwardedNetworkConnection, networkConnection);
  });
});

async function getNetworkHookHandlers(): Promise<{
  readonly newConnection: NonNullable<NetworkHooks["newConnection"]>;
  readonly onRequest: NonNullable<NetworkHooks["onRequest"]>;
  readonly closeConnection: NonNullable<NetworkHooks["closeConnection"]>;
}> {
  const hookHandlers = await networkHookHandlersFactory();
  const newConnection = hookHandlers.newConnection;
  const onRequest = hookHandlers.onRequest;
  const closeConnection = hookHandlers.closeConnection;

  assert.notEqual(newConnection, undefined);
  assert.notEqual(onRequest, undefined);
  assert.notEqual(closeConnection, undefined);

  if (
    newConnection === undefined ||
    onRequest === undefined ||
    closeConnection === undefined
  ) {
    throw new Error("Missing network hook handlers");
  }

  return {
    newConnection,
    onRequest,
    closeConnection,
  };
}

function createNetworkConnection<
  ChainTypeT extends ChainType | string = ChainType,
>(): NetworkConnection<ChainTypeT> {
  return {
    id: 1,
    networkName: "default",
    networkConfig:
      {} as unknown as NetworkConnection<ChainTypeT>["networkConfig"],
    chainType: "generic" as ChainTypeT,
    provider: {} as unknown as NetworkConnection<ChainTypeT>["provider"],
    ethers: {} as unknown as NetworkConnection<ChainTypeT>["ethers"],
    close: async (): Promise<void> => {},
  };
}

function createJsonRpcRequest(method: string = "eth_blockNumber"): JsonRpcRequest {
  return {
    jsonrpc: "2.0",
    id: 1,
    method,
    params: [],
  };
}
