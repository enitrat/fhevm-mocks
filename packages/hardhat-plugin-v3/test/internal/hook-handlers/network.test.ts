import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import { FhevmType, MockCoprocessor, relayer } from "@fhevm/mock-utils";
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
import { createMockFhevmApi } from "../fhevm-api.ts";
import { createHookContext } from "./fixtures.ts";

import { HardhatFhevmError } from "../../../src/error.ts";
import { fhevmContext } from "../../../src/internal/hook-handlers/hre.ts";
import type { FhevmEnvironmentLike } from "../../../src/internal/hook-handlers/hre.ts";
import networkHookHandlersFactory, {
  createNewConnectionHookHandler,
} from "../../../src/internal/hook-handlers/network.ts";
import { setActiveMockCoprocessor } from "../../../src/internal/mock-coprocessor-context.ts";
import { isRecord } from "../../../src/internal/type-guards.ts";
import type { HardhatFhevmRuntimeEnvironment } from "../../../src/types.ts";

describe("network hook handlers", () => {
  afterEach(() => {
    fhevmContext["fhevmEnv"] = undefined;
    setActiveMockCoprocessor(undefined);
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
    const expectedFhevmApi = createMockFhevmApi();
    let nextInvocationCount = 0;
    let forwardedContext: HookContext | undefined;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(expectedFhevmApi);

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
    assert.equal(actualConnection["fhevm"], expectedFhevmApi);
  });

  it("invokes mock infrastructure setup with the new connection provider", async () => {
    const hookContext = createHookContext();
    const expectedConnection = createNetworkConnection<"generic">();
    const expectedFhevmApi = createMockFhevmApi();
    const expectedEthersProvider = {
      async getSigner() {
        return {
          async getAddress() {
            return "0x0000000000000000000000000000000000000001";
          },
        };
      },
    } as unknown as NetworkConnection<"generic">["ethers"]["provider"];
    expectedConnection["ethers"] = {
      provider: expectedEthersProvider,
    } as NetworkConnection<"generic">["ethers"];
    let infrastructureSetupCount = 0;
    let setupProvider:
      | NetworkConnection<"generic">["provider"]
      | undefined;
    let setupDependencies: unknown;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(expectedFhevmApi);

    const newConnection = createNewConnectionHookHandler(
      async (provider, dependenciesOverrides): Promise<void> => {
        infrastructureSetupCount += 1;
        setupProvider = provider;
        setupDependencies = dependenciesOverrides;
      },
    );

    const actualConnection = await newConnection(
      hookContext,
      async () => expectedConnection,
    );

    assert.equal(actualConnection, expectedConnection);
    assert.equal(infrastructureSetupCount, 1);
    assert.equal(setupProvider, expectedConnection["provider"]);
    assert.equal(
      typeof (
        isRecord(setupDependencies)
          ? setupDependencies["createReadonlyProvider"]
          : undefined
      ),
      "function",
    );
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

  it("propagates mock infrastructure setup errors from newConnection", async () => {
    const hookContext = createHookContext();
    const expectedError = new Error("mock infrastructure setup failed");
    const newConnection = createNewConnectionHookHandler(
      async (): Promise<void> => {
        throw expectedError;
      },
    );

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      newConnection(
        hookContext,
        async (): Promise<NetworkConnection<"generic">> =>
          createNetworkConnection<"generic">(),
      ),
      expectedError,
    );
  });

  it("throws when newConnection is called before fhevm environment initialization", async () => {
    const { newConnection } = await getNetworkHookHandlers();
    const hookContext = createHookContext();

    await assert.rejects(
      newConnection(
        hookContext,
        async (): Promise<NetworkConnection<"generic">> =>
          createNetworkConnection<"generic">(),
      ),
      (error: unknown): boolean => {
        assert.equal(error instanceof HardhatFhevmError, true);
        if (error instanceof HardhatFhevmError) {
          assert.equal(error.message, "FhevmEnvironment not initialized");
        }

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

  it("passes through evm_revert requests to next handler", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest: JsonRpcRequest = {
      ...createJsonRpcRequest("evm_revert"),
      params: ["0x1"],
    };
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: true,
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

  it("syncs coprocessor state after evm_revert when api exposes handleEvmRevert", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest: JsonRpcRequest = {
      ...createJsonRpcRequest("evm_revert"),
      params: ["0x1"],
    };
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: true,
    };
    let handledBlockNumber: number | undefined;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi(), {
      async handleEvmRevert(newBlockNumber) {
        handledBlockNumber = newBlockNumber;
      },
    });

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      jsonRpcRequest,
      async (
        _nextContext,
        _nextNetworkConnection,
        nextJsonRpcRequest,
      ): Promise<JsonRpcResponse> => {
        if (nextJsonRpcRequest.method === "evm_revert") {
          return expectedResponse;
        }

        if (nextJsonRpcRequest.method === "eth_blockNumber") {
          return {
            jsonrpc: "2.0",
            id: nextJsonRpcRequest.id,
            result: "0x0a",
          };
        }

        throw new Error(`Unexpected method: ${nextJsonRpcRequest.method}`);
      },
    );

    assert.equal(actualResponse, expectedResponse);
    assert.equal(handledBlockNumber, 10);
  });

  it("passes through eth_sendTransaction requests to next handler", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest: JsonRpcRequest = {
      ...createJsonRpcRequest("eth_sendTransaction"),
      params: [
        {
          from: "0x0000000000000000000000000000000000000001",
          to: "0x0000000000000000000000000000000000000002",
          data: "0x1234",
        },
      ],
    };
    const expectedResponse: JsonRpcResponse = {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result:
        "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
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

  it("mutates eth_sendTransaction errors when fhevm parsing succeeds", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest: JsonRpcRequest = {
      ...createJsonRpcRequest("eth_sendTransaction"),
      params: [],
    };
    const expectedError = new Error("execution reverted");
    let tryParseCalls = 0;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async tryParseFhevmError() {
        tryParseCalls += 1;
        return {
          shortMessage: "Invalid signer for encrypted input.",
        };
      },
    }));

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        jsonRpcRequest,
        async (): Promise<JsonRpcResponse> => {
          throw expectedError;
        },
      ),
      (error: unknown): boolean => {
        assert.equal(error, expectedError);
        assert.equal(tryParseCalls, 1);
        assert.equal(
          expectedError.message,
          "Invalid signer for encrypted input.",
        );
        return true;
      },
    );
  });

  it("falls back to parsed error type and name for eth_sendTransaction errors", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest: JsonRpcRequest = {
      ...createJsonRpcRequest("eth_sendTransaction"),
      params: [],
    };
    const expectedError = new Error("execution reverted");
    let tryParseCalls = 0;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async tryParseFhevmError() {
        tryParseCalls += 1;
        return {
          type: "InputProof",
          name: "ACLMismatch",
        };
      },
    }));

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        jsonRpcRequest,
        async (): Promise<JsonRpcResponse> => {
          throw expectedError;
        },
      ),
      (error: unknown): boolean => {
        assert.equal(error, expectedError);
        assert.equal(tryParseCalls, 1);
        assert.equal(expectedError.message, "FHEVM InputProof error 'ACLMismatch'");
        return true;
      },
    );
  });

  it("keeps original eth_sendTransaction error message when parser throws", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest: JsonRpcRequest = {
      ...createJsonRpcRequest("eth_sendTransaction"),
      params: [],
    };
    const expectedError = new Error("execution reverted");
    let tryParseCalls = 0;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async tryParseFhevmError() {
        tryParseCalls += 1;
        throw new Error("fhevm parser failure");
      },
    }));

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        jsonRpcRequest,
        async (): Promise<JsonRpcResponse> => {
          throw expectedError;
        },
      ),
      (error: unknown): boolean => {
        assert.equal(error, expectedError);
        assert.equal(tryParseCalls, 1);
        assert.equal(expectedError.message, "execution reverted");
        return true;
      },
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

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async getRelayerMetadata() {
        return expectedResult;
      },
    }));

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

  it("throws for relayer metadata requests when context is uninitialized", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_METADATA);

    fhevmContext["fhevmEnv"] = undefined;

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        jsonRpcRequest,
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing relayer metadata method to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_METADATA}': relayer metadata method is unavailable`,
        );
        return true;
      },
    );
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
        startTimestamp: currentTimestampString(),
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

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async userDecrypt() {
        return {
          "0x1111": 7n,
          "0x3333": true,
        };
      },
    }));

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

  it("throws for fhevm_relayer_v1_user_decrypt requests with invalid payloads", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              unexpected: true,
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected invalid user decrypt payload to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Invalid payload for RPC method '${relayer.RELAYER_V1_USER_DECRYPT}'`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests when fhevm API is uninitialized", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = undefined;

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createUserDecryptPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected uninitialized fhevm API to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_USER_DECRYPT}': fhevm API is not initialized`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests when relayer metadata method is unavailable", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);
    const fhevmApi = createMockFhevmApi();

    Object.defineProperty(fhevmApi, "getRelayerMetadata", {
      value: undefined,
    });

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(fhevmApi);

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createUserDecryptPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing relayer metadata method to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_USER_DECRYPT}': relayer metadata method is unavailable`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests with empty publicKey", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              ...createUserDecryptPayload(),
              publicKey: "",
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected empty publicKey to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.match(error.message, /publicKey is empty/);
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests with empty contractAddresses", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              ...createUserDecryptPayload(),
              contractAddresses: [],
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected empty contractAddresses to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(error.message, "contractAddresses is empty");
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests with too many contractAddresses", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              ...createUserDecryptPayload(),
              contractAddresses: Array.from(
                { length: 11 },
                (_, i) => `0x${i.toString(16).padStart(4, "0")}`,
              ),
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected too many contractAddresses to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          "contractAddresses max length of 10 exceeded",
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests with zero durationDays", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              ...createUserDecryptPayload(),
              requestValidity: {
                startTimestamp: currentTimestampString(),
                durationDays: "0",
              },
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected zero durationDays to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(error.message, "durationDays is null");
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_user_decrypt requests with expired deadline", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              ...createUserDecryptPayload(),
              requestValidity: {
                startTimestamp: "10",
                durationDays: "1",
              },
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected expired deadline to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(error.message, "User decrypt request has expired");
        return true;
      },
    );
  });

  it("intercepts fhevm_relayer_v1_public_decrypt requests", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);
    let nextInvocationCount = 0;

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async publicDecrypt() {
        return [4n, false];
      },
    }));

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

  it("throws for fhevm_relayer_v1_public_decrypt requests with invalid payloads", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              ciphertextHandles: "not-an-array",
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected invalid public decrypt payload to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Invalid payload for RPC method '${relayer.RELAYER_V1_PUBLIC_DECRYPT}'`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_public_decrypt requests when fhevm API is uninitialized", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);

    fhevmContext["fhevmEnv"] = undefined;

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createPublicDecryptPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected uninitialized fhevm API to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_PUBLIC_DECRYPT}': fhevm API is not initialized`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_public_decrypt requests when relayer metadata ACLAddress is missing", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);
    const fhevmApi = createMockFhevmApi({
      async publicDecrypt() {
        return [];
      },
    });

    Object.defineProperty(fhevmApi, "getRelayerMetadata", {
      value: async () => ({
        version: "0.0.0",
        chainId: 31337,
        gatewayChainId: 31337,
        CoprocessorAddress: "0x0000000000000000000000000000000000000000",
        KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
        InputVerifierAddress: "0x0000000000000000000000000000000000000000",
        relayerSignerAddress: "0x0000000000000000000000000000000000000000",
      }),
    });

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(fhevmApi);

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createPublicDecryptPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing ACLAddress metadata to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_PUBLIC_DECRYPT}': relayer metadata ACLAddress is missing`,
        );
        return true;
      },
    );
  });

  it("serializes numeric decrypt outputs as even-length hex", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async publicDecrypt() {
        return [15n];
      },
    }));

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [
          {
            ciphertextHandles: ["0x1111"],
            extraData: "0x",
          },
        ],
      },
      async (): Promise<JsonRpcResponse> => {
        throw new Error("Expected relayer decrypt request to be intercepted");
      },
    );

    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        decrypted_value: AbiCoder.defaultAbiCoder().encode(["bytes[]"], [["0x0f"]]),
        signatures: [],
      },
    });
  });

  it("serializes negative numeric decrypt outputs as 0x", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_PUBLIC_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async publicDecrypt() {
        return [-1n, -2n];
      },
    }));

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
        throw new Error("Expected relayer decrypt request to be intercepted");
      },
    );

    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        decrypted_value: AbiCoder.defaultAbiCoder().encode(
          ["bytes[]"],
          [["0x", "0x"]],
        ),
        signatures: [],
      },
    });
  });

  it("serializes non-hex string user decrypt outputs as utf8 hex", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async userDecrypt() {
        return {
          "0x1111": "plain-text",
        };
      },
    }));

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [
          {
            handleContractPairs: [
              { handle: "0x1111", contractAddress: "0x2222" },
            ],
            requestValidity: {
              startTimestamp: currentTimestampString(),
              durationDays: "1",
            },
            contractsChainId: "31337",
            contractAddresses: ["0x2222"],
            userAddress: "0x3333",
            signature: "0x4444",
            publicKey: "0x5555",
            extraData: "0x",
          },
        ],
      },
      async (): Promise<JsonRpcResponse> => {
        throw new Error("Expected relayer decrypt request to be intercepted");
      },
    );

    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        payload: {
          decrypted_values: ["0x706c61696e2d74657874"],
        },
        signature:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
      },
    });
  });

  it("serializes empty string decrypt outputs as 0x", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_USER_DECRYPT);

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async userDecrypt() {
        return {
          "0x1111": "",
        };
      },
    }));

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [
          {
            handleContractPairs: [
              { handle: "0x1111", contractAddress: "0x2222" },
            ],
            requestValidity: {
              startTimestamp: currentTimestampString(),
              durationDays: "1",
            },
            contractsChainId: "31337",
            contractAddresses: ["0x2222"],
            userAddress: "0x3333",
            signature: "0x4444",
            publicKey: "0x5555",
            extraData: "0x",
          },
        ],
      },
      async (): Promise<JsonRpcResponse> => {
        throw new Error("Expected relayer decrypt request to be intercepted");
      },
    );

    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: {
        payload: {
          decrypted_values: ["0x"],
        },
        signature:
          "0x0000000000000000000000000000000000000000000000000000000000000000",
      },
    });
  });

  it("intercepts fhevm_relayer_v1_input_proof requests when a mock coprocessor is active", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);
    const requestPayload = createInputProofPayload();
    let nextInvocationCount = 0;
    let observedContractChainId: number | undefined;
    let observedContractAddress: string | undefined;
    let observedUserAddress: string | undefined;
    let observedExtraData: string | undefined;
    const insertedHandles: {
      readonly handle: string;
      readonly clearTextValue: string;
      readonly metadata: Record<string, unknown>;
    }[] = [];

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    setActiveMockCoprocessor(
      createMockCoprocessor({
        async computeCoprocessorSignatures(
          _handlesBytes32List: readonly Uint8Array[],
          contractChainId: number,
          contractAddress: string,
          userAddress: string,
          extraData: string,
        ) {
          observedContractChainId = contractChainId;
          observedContractAddress = contractAddress;
          observedUserAddress = userAddress;
          observedExtraData = extraData;

          return {
            handles: ["1111"],
            signatures: ["0xdeadbeef"],
          };
        },
        async insertHandleBytes32(
          handle: string,
          clearTextValue: string,
          metadata: unknown,
        ) {
          insertedHandles.push({
            handle,
            clearTextValue,
            metadata: metadata as Record<string, unknown>,
          });
        },
      }),
    );

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [requestPayload],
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
        handles: ["1111"],
        signatures: ["0xdeadbeef"],
      },
    });
    assert.equal(observedContractChainId, 31337);
    assert.equal(observedContractAddress, requestPayload["contractAddress"]);
    assert.equal(observedUserAddress, requestPayload["userAddress"]);
    assert.equal(observedExtraData, requestPayload["extraData"]);
    assert.deepEqual(insertedHandles, [
      {
        handle: "0x1111",
        clearTextValue: requestPayload["mockData"]["clearTextValuesBigIntHex"][0],
        metadata: requestPayload["mockData"]["metadatas"][0],
      },
    ]);
  });

  it("throws for fhevm_relayer_v1_input_proof requests with invalid payloads", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              invalid: true,
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected invalid input-proof payload to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Invalid payload for RPC method '${relayer.RELAYER_V1_INPUT_PROOF}'`,
        );
        return true;
      },
    );
  });

  it("throws when relayer input-proof ACL address mismatches relayer metadata", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);
    const requestPayload = createInputProofPayload();
    const expectedAclAddress = "0x00000000000000000000000000000000000000aa";

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi({
      async getRelayerMetadata() {
        return {
          version: "0.0.0",
          chainId: 31337,
          gatewayChainId: 31337,
          ACLAddress: expectedAclAddress,
          CoprocessorAddress: "0x0000000000000000000000000000000000000000",
          KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
          InputVerifierAddress: "0x0000000000000000000000000000000000000000",
          relayerSignerAddress: "0x0000000000000000000000000000000000000000",
        };
      },
    }));

    setActiveMockCoprocessor(
      createMockCoprocessor({
        async computeCoprocessorSignatures() {
          throw new Error(
            "Expected ACL mismatch to fail before coprocessor signature computation",
          );
        },
      }),
    );

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [requestPayload],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected input-proof request to be intercepted");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.match(
          error.message,
          new RegExp(
            `^ACL address mismatch\\. Expecting ${expectedAclAddress}, got ${requestPayload["mockData"]["aclContractAddress"]} instead\\.$`,
          ),
        );
        return true;
      },
    );
  });

  it("throws when relayer input-proof metadata method is unavailable", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);
    const fhevmApi = createMockFhevmApi();

    Object.defineProperty(fhevmApi, "getRelayerMetadata", {
      value: undefined,
    });

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(fhevmApi);
    setActiveMockCoprocessor(createMockCoprocessor({}));

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createInputProofPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing relayer metadata method to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_INPUT_PROOF}': relayer metadata method is unavailable`,
        );
        return true;
      },
    );
  });

  it("throws when relayer input-proof metadata ACLAddress is missing", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);
    const fhevmApi = createMockFhevmApi();

    Object.defineProperty(fhevmApi, "getRelayerMetadata", {
      value: async () => ({
        version: "0.0.0",
        chainId: 31337,
        gatewayChainId: 31337,
        CoprocessorAddress: "0x0000000000000000000000000000000000000000",
        KMSVerifierAddress: "0x0000000000000000000000000000000000000000",
        InputVerifierAddress: "0x0000000000000000000000000000000000000000",
        relayerSignerAddress: "0x0000000000000000000000000000000000000000",
      }),
    });

    fhevmContext["fhevmEnv"] = createFhevmEnvLike(fhevmApi);
    setActiveMockCoprocessor(createMockCoprocessor({}));

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createInputProofPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing ACLAddress metadata to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_INPUT_PROOF}': relayer metadata ACLAddress is missing`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_relayer_v1_input_proof requests when no mock coprocessor is active", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.RELAYER_V1_INPUT_PROOF);
    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [createInputProofPayload()],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing mock coprocessor to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.RELAYER_V1_INPUT_PROOF}': mock coprocessor is not initialized`,
        );
        return true;
      },
    );
  });

  it("intercepts fhevm_getClearText requests when a mock coprocessor is active", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.FHEVM_GET_CLEAR_TEXT);
    let nextInvocationCount = 0;
    let queriedHandles: readonly string[] | undefined;

    setActiveMockCoprocessor(
      createMockCoprocessor({
        async queryHandlesBytes32AsHex(handles: readonly string[]) {
          queriedHandles = handles;
          return ["0x01", "0x02"];
        },
      }),
    );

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
      result: ["0x01", "0x02"],
    });
    assert.deepEqual(queriedHandles, ["0x1111", "0x2222"]);
  });

  it("normalizes fhevm_getClearText handles without a 0x prefix", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.FHEVM_GET_CLEAR_TEXT);
    let nextInvocationCount = 0;
    let queriedHandles: readonly string[] | undefined;

    setActiveMockCoprocessor(
      createMockCoprocessor({
        async queryHandlesBytes32AsHex(handles: readonly string[]) {
          queriedHandles = handles;
          return ["0xaa", "0xbb"];
        },
      }),
    );

    const actualResponse = await onRequest(
      hookContext,
      networkConnection,
      {
        ...jsonRpcRequest,
        params: [["1111", "2222"]],
      },
      async (): Promise<JsonRpcResponse> => {
        nextInvocationCount += 1;
        return {
          jsonrpc: "2.0",
          id: jsonRpcRequest.id,
          result: "unexpected",
        };
      },
    );

    assert.equal(nextInvocationCount, 0);
    assert.deepEqual(actualResponse, {
      jsonrpc: "2.0",
      id: jsonRpcRequest.id,
      result: ["0xaa", "0xbb"],
    });
    assert.deepEqual(queriedHandles, ["0x1111", "0x2222"]);
  });

  it("throws for fhevm_getClearText requests with invalid payloads", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.FHEVM_GET_CLEAR_TEXT);

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [
            {
              invalid: true,
            },
          ],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected invalid clear-text payload to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Invalid payload for RPC method '${relayer.FHEVM_GET_CLEAR_TEXT}'`,
        );
        return true;
      },
    );
  });

  it("throws for fhevm_getClearText requests when no mock coprocessor is active", async () => {
    const { onRequest } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const jsonRpcRequest = createJsonRpcRequest(relayer.FHEVM_GET_CLEAR_TEXT);
    fhevmContext["fhevmEnv"] = createFhevmEnvLike(createMockFhevmApi());

    await assert.rejects(
      onRequest(
        hookContext,
        networkConnection,
        {
          ...jsonRpcRequest,
          params: [["0x1111"]],
        },
        async (): Promise<JsonRpcResponse> => {
          throw new Error("Expected missing mock coprocessor to throw");
        },
      ),
      (error: unknown): boolean => {
        if ((error instanceof HardhatFhevmError) === false) {
          return false;
        }

        assert.equal(
          error.message,
          `Unable to handle RPC method '${relayer.FHEVM_GET_CLEAR_TEXT}': mock coprocessor is not initialized`,
        );
        return true;
      },
    );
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

  it("propagates closeConnection errors from next handler", async () => {
    const { closeConnection } = await getNetworkHookHandlers();
    const hookContext = createHookContext();
    const networkConnection = createNetworkConnection<"generic">();
    const expectedError = new Error("closeConnection failed");

    await assert.rejects(
      closeConnection(
        hookContext,
        networkConnection,
        async (): Promise<void> => {
          throw expectedError;
        },
      ),
      expectedError,
    );
  });
});

type MockCoprocessorMethods = Pick<
  MockCoprocessor,
  "computeCoprocessorSignatures" | "insertHandleBytes32" | "queryHandlesBytes32AsHex"
>;

function createMockCoprocessor(
  overrides: Partial<MockCoprocessorMethods>,
): MockCoprocessor {
  const mockCoprocessor = new MockCoprocessor();

  mockCoprocessor.computeCoprocessorSignatures =
    overrides["computeCoprocessorSignatures"] ??
    (async () => {
      throw new Error("Mock coprocessor signature computation was not configured");
    });
  mockCoprocessor.insertHandleBytes32 =
    overrides["insertHandleBytes32"] ??
    (async () => {});
  mockCoprocessor.queryHandlesBytes32AsHex =
    overrides["queryHandlesBytes32AsHex"] ??
    (async () => {
      return [];
    });

  return mockCoprocessor;
}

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
    networkConfig: {} as NetworkConnection<ChainTypeT>["networkConfig"],
    chainType: "generic" as ChainTypeT,
    provider: {} as NetworkConnection<ChainTypeT>["provider"],
    fhevm: createMockFhevmApi(),
    ethers: {} as NetworkConnection<ChainTypeT>["ethers"],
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

function createUserDecryptPayload(): {
  readonly handleContractPairs: readonly {
    readonly handle: string;
    readonly contractAddress: string;
  }[];
  readonly requestValidity: {
    readonly startTimestamp: string;
    readonly durationDays: string;
  };
  readonly contractsChainId: string;
  readonly contractAddresses: readonly string[];
  readonly userAddress: string;
  readonly signature: string;
  readonly publicKey: string;
  readonly extraData: string;
} {
  return {
    handleContractPairs: [
      { handle: "0x1111", contractAddress: "0x2222" },
    ],
    requestValidity: {
      startTimestamp: currentTimestampString(),
      durationDays: "1",
    },
    contractsChainId: "31337",
    contractAddresses: ["0x2222"],
    userAddress: "0x3333",
    signature: "0x4444",
    publicKey: "0x5555",
    extraData: "0x",
  };
}

function createPublicDecryptPayload(): {
  readonly ciphertextHandles: readonly string[];
  readonly extraData: string;
} {
  return {
    ciphertextHandles: ["0x1111"],
    extraData: "0x",
  };
}

type InputProofPayload = {
  readonly contractAddress: string;
  readonly userAddress: string;
  readonly ciphertextWithInputVerification: string;
  readonly contractChainId: string;
  readonly extraData: string;
  readonly mockData: {
    readonly clearTextValuesBigIntHex: readonly [string];
    readonly metadatas: readonly [Record<string, unknown>];
    readonly fheTypes: readonly [number];
    readonly fhevmTypes: readonly [FhevmType];
    readonly aclContractAddress: string;
    readonly random32List: readonly [string];
  };
};

function createInputProofPayload(): InputProofPayload {
  return {
    contractAddress: "0x0000000000000000000000000000000000000001",
    userAddress: "0x0000000000000000000000000000000000000002",
    ciphertextWithInputVerification: "0x1234",
    contractChainId: "31337",
    extraData: "0x",
    mockData: {
      clearTextValuesBigIntHex: ["0x2a"],
      metadatas: [
        {
          type: "test",
        },
      ],
      fheTypes: [2],
      fhevmTypes: [FhevmType.euint8],
      aclContractAddress: "0x0000000000000000000000000000000000000000",
      random32List: ["0x00"],
    },
  };
}

function createFhevmEnvLike(
  fhevmApi: HardhatFhevmRuntimeEnvironment,
  overrides?: Partial<Pick<FhevmEnvironmentLike, "handleEvmRevert">>,
): FhevmEnvironmentLike {
  return {
    externalFhevmApi: fhevmApi,
    async handleEvmRevert(newBlockNumber: number): Promise<void> {
      if (overrides?.handleEvmRevert) {
        await overrides.handleEvmRevert(newBlockNumber);
      }
    },
  };
}

function currentTimestampString(): string {
  return String(Math.floor(Date.now() / 1000));
}
