import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { FhevmHandleCoder } from "@fhevm/mock-utils";
import { relayer } from "@fhevm/mock-utils";
import { AbiCoder } from "ethers";
import type { HookContext, NetworkHooks } from "hardhat/types/hooks";
import type {
  ChainType,
  NetworkConnection,
} from "hardhat/types/network";
import type {
  JsonRpcRequest,
  JsonRpcResponse,
} from "hardhat/types/providers";
import type { HardhatFhevmRuntimeEnvironment } from "../../../src/types.js";
import { createHookContext } from "./fixtures.ts";

import { fhevmContext } from "../../../src/internal/hook-handlers/hre.ts";
import networkHookHandlersFactory from "../../../src/internal/hook-handlers/network.ts";

describe("network hook handlers", () => {
  afterEach(() => {
    fhevmContext["fhevmEnv"] = undefined;
  });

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

  it("propagates onRequest errors from next handler", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest();
    const expectedError = new Error("onRequest failed");

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        jsonRpcRequest,
        async (): Promise<JsonRpcResponse> => {
          throw expectedError;
        },
      ),
      expectedError,
    );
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

  it("intercepts fhevm_relayer_metadata requests", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_METADATA);
    const expectedResult = {
      version: "0.0.0",
      chainId: 31337,
      gatewayChainId: 31337,
      ACLAddress: "0x0000000000000000000000000000000000000000",
      CoprocessorAddress: "0x0000000000000000000000000000000000000000",
      KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
      InputVerifierAddress: "0x0000000000000000000000000000000000000000",
      relayerSignerAddress: "0x0000000000000000000000000000000000000000",
    };
    let nextInvocationCount = 0;

    fhevmContext["fhevmEnv"] = {
      externalFhevmApi: createMockFhevmApi({
        async getRelayerMetadata() {
          return expectedResult;
        },
      }),
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        return {
          jsonrpc: "2.0",
          id: 1,
          result: "unexpected",
        };
      },
    );

    assert.equal(nextInvocationCount, 0);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: expectedResult,
    });
  });

  it("intercepts fhevm_relayer_v1_user_decrypt requests", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);
    const payload = {
      handleContractPairs: [
        { handle: "0x1111", contractAddress: "0x2222" },
        { handle: "0x3333", contractAddress: "0x4444" },
      ],
      requestValidity: {
        startTimestamp: "10",
        durationDays: "1",
      },
      contractsChainId: "31337",
      contractAddresses: ["0x2222", "0x4444"],
      userAddress: "0x5555",
      signature: "0x6666",
      publicKey: "0x7777",
      extraData: "0x",
    };
    let nextInvocationCount = 0;

    fhevmContext["fhevmEnv"] = {
      externalFhevmApi: createMockFhevmApi({
        async userDecrypt() {
          return {
            "0x1111": 7n,
            "0x3333": true,
          };
        },
      }),
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [payload],
      },
      async (): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        return {
          jsonrpc: "2.0",
          id: 1,
          result: "unexpected",
        };
      },
    );

    assert.equal(nextInvocationCount, 0);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        payload: {
          decrypted_values: ["0x07", "0x01"],
        },
        signature:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
      },
    });
  });

  it("intercepts fhevm_relayer_v1_public_decrypt requests", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);
    let nextInvocationCount = 0;

    fhevmContext["fhevmEnv"] = {
      externalFhevmApi: createMockFhevmApi({
        async publicDecrypt() {
          return [4n, false];
        },
      }),
    };

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [
          {
            ciphertextHandles: ["0x1111", "0x2222"],
            extraData: "0x",
          },
        ],
      },
      async (): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        return {
          jsonrpc: "2.0",
          id: 1,
          result: "unexpected",
        };
      },
    );

    assert.equal(nextInvocationCount, 0);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        decrypted_value: AbiCoder.defaultAbiCoder().encode(
          ["bytes[]"],
          [["0x04", "0x00"]],
        ),
        signatures: [],
      },
    });
  });

  it("intercepts fhevm_relayer_v1_input_proof requests", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);
    let nextInvocationCount = 0;

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [
          {
            contractAddress: "0x1111",
          },
        ],
      },
      async (): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        return {
          jsonrpc: "2.0",
          id: 1,
          result: "unexpected",
        };
      },
    );

    assert.equal(nextInvocationCount, 0);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        handles: [],
        signatures: [],
      },
    });
  });

  it("intercepts fhevm_getClearText requests", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.FHEVM_GET_CLEAR_TEXT);
    let nextInvocationCount = 0;

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [["0x1111", "0x2222"]],
      },
      async (): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        return {
          jsonrpc: "2.0",
          id: 1,
          result: "unexpected",
        };
      },
    );

    assert.equal(nextInvocationCount, 0);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: ["0x", "0x"],
    });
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

function createMockFhevmApi(
  overrides: Partial<
    HardhatFhevmRuntimeEnvironment & {
      getRelayerMetadata: () => Promise<unknown>;
    }
  > = {},
): HardhatFhevmRuntimeEnvironment {
  return {
    isMock: true,
    debugger: {
      createHandleCoder() {
        return new FhevmHandleCoder(
          "0x0000000000000000000000000000000000000000",
          31337,
        );
      },
      async createDecryptionSignatures() {
        return [];
      },
      async decryptEbool() {
        return false;
      },
      async decryptEuint() {
        return 0n;
      },
      async decryptEaddress() {
        return "0x0000000000000000000000000000000000000000";
      },
    },
    async initializeCLIApi() {},
    parseCoprocessorEvents() {
      return [];
    },
    computeTransactionHCU() {
      return {
        totalCost: 0n,
      };
    },
    async assertCoprocessorInitialized() {},
    async getCoprocessorConfig() {
      return {
        ACLAddress: "0x0000000000000000000000000000000000000000",
        CoprocessorAddress: "0x0000000000000000000000000000000000000000",
        KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
      };
    },
    async getRelayerMetadata() {
      return {
        version: "0.0.0",
        chainId: 31337,
        gatewayChainId: 31337,
        ACLAddress: "0x0000000000000000000000000000000000000000",
        CoprocessorAddress: "0x0000000000000000000000000000000000000000",
        KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
        InputVerifierAddress: "0x0000000000000000000000000000000000000000",
        relayerSignerAddress: "0x0000000000000000000000000000000000000000",
      };
    },
    revertedWithCustomErrorArgs(_contractName: string, customErrorName: string) {
      return [{ interface: {} }, customErrorName] as const;
    },
    async tryParseFhevmError() {
      return undefined;
    },
    createEncryptedInput() {
      return {};
    },
    createEIP712() {
      return {};
    },
    generateKeypair() {
      return {
        publicKey:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
        privateKey:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
      };
    },
    async userDecrypt() {
      return {};
    },
    async publicDecrypt() {
      return [];
    },
    async userDecryptEbool() {
      return false;
    },
    async publicDecryptEbool() {
      return false;
    },
    async userDecryptEuint() {
      return 0n;
    },
    async publicDecryptEuint() {
      return 0n;
    },
    async userDecryptEaddress() {
      return "0x0000000000000000000000000000000000000000";
    },
    async publicDecryptEaddress() {
      return "0x0000000000000000000000000000000000000000";
    },
    ...overrides,
  };
}
