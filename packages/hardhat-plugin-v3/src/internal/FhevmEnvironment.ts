import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import {
  FhevmHandleCoder,
  FhevmHandle,
  FhevmType,
  FhevmDBMap,
  getCoprocessorConfig as readCoprocessorConfig,
  MockCoprocessor,
  relayer,
} from "@fhevm/mock-utils";
import type { CoprocessorConfig, MinimalProvider } from "@fhevm/mock-utils";
import { BrowserProvider, Contract, Interface, ZeroAddress, getAddress, hexlify, isAddress } from "ethers";

import { HardhatFhevmError } from "../error.js";
import type {
  FhevmScalar,
  HardhatFhevmRuntimeDebugger,
  HardhatFhevmRuntimeEnvironment,
} from "../types.js";
import constants from "./constants.js";
import { getActiveMockCoprocessor } from "./mock-coprocessor-context.js";
import { getLatestProvider } from "./provider-context.js";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as const;
const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;
const ZERO_COPROCESSOR_CONFIG: CoprocessorConfig = {
  ACLAddress: ZERO_ADDRESS,
  CoprocessorAddress: ZERO_ADDRESS,
  KMSVerifierAddress: ZERO_ADDRESS,
} as const;

type ProviderConnection = {
  readonly provider: MinimalProvider;
  close(): Promise<void>;
};

type Eip1193RequestArguments = {
  readonly method: string;
  readonly params?: readonly unknown[] | Record<string, unknown>;
};

type Eip1193Provider = {
  request(args: Eip1193RequestArguments): Promise<unknown>;
};

type UserDecryptHandleContractPair = {
  readonly handle: string | Uint8Array;
  readonly contractAddress: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray(value) === false
  );
}

function isUserDecryptHandleContractPair(
  value: unknown,
): value is UserDecryptHandleContractPair {
  if (isRecord(value) === false) {
    return false;
  }

  const handle = value["handle"];
  const contractAddress = value["contractAddress"];
  return (
    (typeof handle === "string" || handle instanceof Uint8Array) &&
    typeof contractAddress === "string"
  );
}

function isProviderConnection(value: unknown): value is ProviderConnection {
  if (isRecord(value) === false) {
    return false;
  }

  const provider = value["provider"];
  const close = value["close"];

  if (isRecord(provider) === false || typeof close !== "function") {
    return false;
  }

  const request = provider["request"];
  const send = provider["send"];
  return typeof request === "function" || typeof send === "function";
}

type ProviderConnector = () => Promise<ProviderConnection>;

function getProviderConnectorOrUndefined(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
): ProviderConnector | undefined {
  const networkManager: unknown = hardhatRuntimeEnvironment["network"];
  if (isRecord(networkManager) === false) {
    return undefined;
  }

  const connect = networkManager["connect"];
  if (typeof connect !== "function") {
    return undefined;
  }

  return async () => {
    const connection = await connect.call(networkManager);

    if (isProviderConnection(connection) === false) {
      throw new HardhatFhevmError(
        "Expected Hardhat network.connect() to return a provider connection",
      );
    }

    return connection;
  };
}

async function withProviderConnection<Result>(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  run: (provider: MinimalProvider) => Promise<Result>,
): Promise<Result> {
  const latestProvider = getLatestProvider();
  if (latestProvider !== undefined) {
    return run(latestProvider);
  }

  const providerConnector = getProviderConnectorOrUndefined(hardhatRuntimeEnvironment);
  if (providerConnector === undefined) {
    throw new HardhatFhevmError(
      "Unable to access a network provider for fhevm decrypt operations",
    );
  }

  const connection = await providerConnector();
  try {
    return await run(connection["provider"]);
  } finally {
    await connection.close();
  }
}

async function loadCoprocessorConfigOrUndefined(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  contractAddress: string,
): Promise<CoprocessorConfig | undefined> {
  const latestProvider = getLatestProvider();
  if (latestProvider !== undefined) {
    return readCoprocessorConfig(latestProvider, contractAddress);
  }

  const providerConnector = getProviderConnectorOrUndefined(hardhatRuntimeEnvironment);

  if (providerConnector === undefined) {
    return undefined;
  }

  const connection = await providerConnector();

  try {
    return await readCoprocessorConfig(connection["provider"], contractAddress);
  } finally {
    await connection.close();
  }
}

function isZeroAddress(address: string): boolean {
  return address === ZeroAddress;
}

function isCoprocessorUninitialized(coprocessorConfig: CoprocessorConfig): boolean {
  return (
    isZeroAddress(coprocessorConfig["ACLAddress"]) ||
    isZeroAddress(coprocessorConfig["CoprocessorAddress"]) ||
    isZeroAddress(coprocessorConfig["KMSVerifierAddress"])
  );
}

function formatContractLabel(contractAddress: string, contractName?: string): string {
  return contractName === undefined
    ? `Contract at ${contractAddress}`
    : `Contract ${contractName} at ${contractAddress}`;
}

function createCoprocessorInitializationErrorMessage(
  contractAddress: string,
  contractName?: string,
): string {
  const contractLabel = formatContractLabel(contractAddress, contractName);
  const configFile = `${constants.FHEVM_SOLIDITY_PACKAGE.name}/${constants.FHEVM_SOLIDITY_PACKAGE.configFile}`;
  return `${contractLabel} is not initialized for FHE operations. Make sure it either inherits from ${configFile}:${constants.FHEVM_SOLIDITY_PACKAGE.configContractName} or explicitly calls FHE.setCoprocessor() in its constructor.`;
}

function toEip1193Provider(provider: MinimalProvider): Eip1193Provider {
  if ("request" in provider && typeof provider["request"] === "function") {
    return {
      request: (args) => provider["request"](args),
    };
  }

  if ("send" in provider && typeof provider["send"] === "function") {
    return {
      request: async (args) => {
        const params = args["params"];
        const normalizedParams = Array.isArray(params)
          ? [...params]
          : params === undefined
            ? []
            : [params];
        return provider["send"](args["method"], normalizedParams);
      },
    };
  }

  throw new HardhatFhevmError(
    "Expected provider.request(...) or provider.send(...) for fhevm decrypt operations",
  );
}

async function resolveInputVerifierAddress(
  provider: BrowserProvider,
  coprocessorAddress: string,
): Promise<`0x${string}`> {
  const coprocessor = new Contract(
    coprocessorAddress,
    ["function getInputVerifierAddress() view returns (address)"],
    provider,
  );

  const getInputVerifierAddress = coprocessor["getInputVerifierAddress"];
  if (typeof getInputVerifierAddress !== "function") {
    throw new HardhatFhevmError(
      "Unable to resolve InputVerifier address method from coprocessor contract",
    );
  }

  const rawInputVerifierAddress = await getInputVerifierAddress.call(coprocessor);
  if (typeof rawInputVerifierAddress !== "string" || isAddress(rawInputVerifierAddress) === false) {
    throw new HardhatFhevmError(
      "Unable to resolve InputVerifier address from coprocessor contract",
    );
  }

  return getAddress(rawInputVerifierAddress) as `0x${string}`;
}

async function queryHandleClearTextHex(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  contractAddress: string,
  handleBytes32: string,
): Promise<string> {
  const activeMockCoprocessor = getActiveMockCoprocessor();
  if (activeMockCoprocessor !== undefined) {
    const clearTextHexValues = await activeMockCoprocessor.queryHandlesBytes32AsHex([
      handleBytes32,
    ]);
    const clearTextHex = clearTextHexValues[0];

    if (clearTextHex === undefined || clearTextHex === "0x") {
      throw new HardhatFhevmError(
        `No decrypted value found for handle '${handleBytes32}'`,
      );
    }

    return clearTextHex;
  }

  return withProviderConnection(hardhatRuntimeEnvironment, async (provider) => {
    const coprocessorConfig = await readCoprocessorConfig(provider, contractAddress);
    if (isCoprocessorUninitialized(coprocessorConfig)) {
      throw new HardhatFhevmError(
        createCoprocessorInitializationErrorMessage(contractAddress),
      );
    }

    const eip1193Provider = toEip1193Provider(provider);
    const readonlyProvider = new BrowserProvider(eip1193Provider);
    const signer = await readonlyProvider.getSigner(0);
    const coprocessorAddress = getAddress(
      coprocessorConfig["CoprocessorAddress"],
    ) as `0x${string}`;
    const inputVerifierAddress = await resolveInputVerifierAddress(
      readonlyProvider,
      coprocessorAddress,
    );

    const db = new FhevmDBMap();
    await db.init(0);

    const coprocessor = await MockCoprocessor.create(readonlyProvider, {
      coprocessorContractAddress: coprocessorAddress,
      coprocessorSigners: [signer],
      inputVerifierContractAddress: inputVerifierAddress,
      db,
    });

    const clearTextHexValues = await coprocessor.queryHandlesBytes32AsHex([
      handleBytes32,
    ]);
    const clearTextHex = clearTextHexValues[0];

    if (clearTextHex === undefined || clearTextHex === "0x") {
      throw new HardhatFhevmError(
        `No decrypted value found for handle '${handleBytes32}'`,
      );
    }

    return clearTextHex;
  });
}

function normalizeHandleBytes32Hex(handle: string | Uint8Array): string {
  const handleBytes32Hex = hexlify(handle);
  if (handleBytes32Hex.length !== ZERO_HASH.length) {
    throw new HardhatFhevmError(
      `Invalid encrypted handle '${handleBytes32Hex}', expected a bytes32 hex string`,
    );
  }

  return handleBytes32Hex;
}

async function queryHandlesClearTextHex(
  hardhatRuntimeEnvironment: HardhatRuntimeEnvironment,
  handlesBytes32: readonly string[],
): Promise<readonly string[]> {
  if (handlesBytes32.length === 0) {
    return [];
  }

  const activeMockCoprocessor = getActiveMockCoprocessor();
  if (activeMockCoprocessor !== undefined) {
    return activeMockCoprocessor.queryHandlesBytes32AsHex([...handlesBytes32]);
  }

  return withProviderConnection(hardhatRuntimeEnvironment, async (provider) => {
    const eip1193Provider = toEip1193Provider(provider);
    const result = await eip1193Provider.request({
      method: relayer.FHEVM_GET_CLEAR_TEXT,
      params: [handlesBytes32],
    });

    if (Array.isArray(result) === false) {
      throw new HardhatFhevmError(
        `Expected ${relayer.FHEVM_GET_CLEAR_TEXT} response to be an array`,
      );
    }

    return result.map((value, index) => {
      const handleBytes32 = handlesBytes32[index];
      if (handleBytes32 === undefined) {
        throw new HardhatFhevmError(
          `Expected ${relayer.FHEVM_GET_CLEAR_TEXT} clear text handle at index ${index}`,
        );
      }

      if (typeof value !== "string") {
        throw new HardhatFhevmError(
          `Expected ${relayer.FHEVM_GET_CLEAR_TEXT} clear text for handle '${handleBytes32}' to be a hex string`,
        );
      }
      return value;
    });
  });
}

function toPublicDecryptScalar(
  handleBytes32: string,
  clearTextHex: string,
): bigint | boolean | string {
  if (clearTextHex === "0x") {
    throw new HardhatFhevmError(
      `No decrypted value found for handle '${handleBytes32}'`,
    );
  }

  let fhevmType: FhevmType;
  try {
    fhevmType = FhevmHandle.fromBytes32Hex(handleBytes32)["fhevmType"];
  } catch (error) {
    const parentError = error instanceof Error ? error : undefined;
    throw new HardhatFhevmError(
      `Invalid encrypted handle '${handleBytes32}'`,
      parentError,
    );
  }

  const clearTextValue = BigInt(clearTextHex);
  if (fhevmType === FhevmType.ebool) {
    return clearTextValue === 1n;
  }

  if (fhevmType === FhevmType.eaddress) {
    const clearAddress = `0x${clearTextValue.toString(16).padStart(40, "0")}`;
    return getAddress(clearAddress);
  }

  return clearTextValue;
}

export class FhevmEnvironment {
  public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

  public constructor(hardhatRuntimeEnvironment: HardhatRuntimeEnvironment) {
    const debuggerApi: HardhatFhevmRuntimeDebugger = {
      createHandleCoder() {
        return new FhevmHandleCoder(ZERO_ADDRESS, 31337);
      },
      async createDecryptionSignatures(
        handlesBytes32Hex: string[],
        _clearTextValues: (bigint | string | boolean)[],
      ) {
        return handlesBytes32Hex.map(() => ZERO_HASH);
      },
      async decryptEbool() {
        return false;
      },
      async decryptEuint() {
        return 0n;
      },
      async decryptEaddress() {
        return ZERO_ADDRESS;
      },
    };

    this.externalFhevmApi = {
      isMock: true,
      debugger: debuggerApi,
      async initializeCLIApi() {},
      parseCoprocessorEvents() {
        return [];
      },
      computeTransactionHCU() {
        return {
          totalCost: 0n,
        };
      },
      async assertCoprocessorInitialized(contractAddress: string, contractName?: string) {
        const coprocessorConfig = await loadCoprocessorConfigOrUndefined(
          hardhatRuntimeEnvironment,
          contractAddress,
        );
        if (coprocessorConfig === undefined) {
          return;
        }

        if (isCoprocessorUninitialized(coprocessorConfig)) {
          throw new HardhatFhevmError(
            createCoprocessorInitializationErrorMessage(contractAddress, contractName),
          );
        }
      },
      async getCoprocessorConfig(contractAddress: string) {
        const coprocessorConfig = await loadCoprocessorConfigOrUndefined(
          hardhatRuntimeEnvironment,
          contractAddress,
        );
        if (coprocessorConfig !== undefined) {
          return coprocessorConfig;
        }

        return ZERO_COPROCESSOR_CONFIG;
      },
      async getRelayerMetadata() {
        return {
          version: "0.0.0",
          chainId: 31337,
          gatewayChainId: 31337,
          ACLAddress: ZERO_ADDRESS,
          CoprocessorAddress: ZERO_ADDRESS,
          KMSVerifierAddress: ZERO_ADDRESS,
          InputVerifierAddress: ZERO_ADDRESS,
          relayerSignerAddress: ZERO_ADDRESS,
        };
      },
      revertedWithCustomErrorArgs(_contractName: string, customErrorName: string) {
        return [{ interface: new Interface([]) }, customErrorName] as const;
      },
      async tryParseFhevmError() {
        return undefined;
      },
      async handleEvmRevert() {},
      createEncryptedInput() {
        const values: unknown[] = [];
        const addEncryptedValue = (value: unknown): void => {
          values.push(value);
        };

        return {
          add8: addEncryptedValue,
          add16: addEncryptedValue,
          add32: addEncryptedValue,
          add64: addEncryptedValue,
          add128: addEncryptedValue,
          add256: addEncryptedValue,
          addBool: addEncryptedValue,
          addAddress: addEncryptedValue,
          async encrypt() {
            return {
              handles: values.map(() => ZERO_HASH),
              inputProof: ZERO_HASH,
            };
          },
        };
      },
      createEIP712(
        publicKey: string,
        contractAddresses: readonly string[],
        startTimestamp: string | number,
        durationDays: string | number,
      ) {
        return {
          publicKey,
          contractAddresses,
          startTimestamp,
          durationDays,
        };
      },
      generateKeypair() {
        return {
          publicKey: ZERO_HASH,
          privateKey: ZERO_HASH,
        };
      },
      async userDecrypt(
        handles,
        _privateKey,
        _publicKey,
        _signature,
        _contractAddresses,
        _userAddress,
        _startTimestamp,
        _durationDays,
      ) {
        const decryptedResults: Record<string, FhevmScalar> = {};

        for (const [index, handleContractPair] of handles.entries()) {
          if (isUserDecryptHandleContractPair(handleContractPair) === false) {
            throw new HardhatFhevmError(
              `Invalid user decrypt handle entry at index ${index}`,
            );
          }

          const normalizedHandleBytes32 = normalizeHandleBytes32Hex(
            handleContractPair["handle"],
          );
          const clearTextHex = await queryHandleClearTextHex(
            hardhatRuntimeEnvironment,
            handleContractPair["contractAddress"],
            normalizedHandleBytes32,
          );
          const decryptedValue = toPublicDecryptScalar(
            normalizedHandleBytes32,
            clearTextHex,
          );

          const originalHandle = handleContractPair["handle"];
          if (typeof originalHandle === "string") {
            decryptedResults[originalHandle] = decryptedValue;
          }
          decryptedResults[normalizedHandleBytes32] = decryptedValue;
        }

        return decryptedResults;
      },
      async publicDecrypt(handles) {
        if (handles.length === 0) {
          return [];
        }

        const handlesBytes32 = handles.map((handle) =>
          normalizeHandleBytes32Hex(handle),
        );
        const clearTextHexValues = await queryHandlesClearTextHex(
          hardhatRuntimeEnvironment,
          handlesBytes32,
        );

        return clearTextHexValues.map((clearTextHex, index) => {
          const handleBytes32 = handlesBytes32[index];
          if (handleBytes32 === undefined) {
            throw new HardhatFhevmError(
              "Encountered unexpected decrypted handle index mismatch",
            );
          }

          return toPublicDecryptScalar(handleBytes32, clearTextHex);
        });
      },
      async userDecryptEbool(
        handleBytes32: string,
        contractAddress: string,
        _user,
        _options,
      ) {
        const normalizedHandleBytes32 = normalizeHandleBytes32Hex(handleBytes32);
        const clearTextHex = await queryHandleClearTextHex(
          hardhatRuntimeEnvironment,
          contractAddress,
          normalizedHandleBytes32,
        );
        const decryptedValue = toPublicDecryptScalar(
          normalizedHandleBytes32,
          clearTextHex,
        );
        if (typeof decryptedValue !== "boolean") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected boolean`,
          );
        }

        return decryptedValue;
      },
      async publicDecryptEbool(handleBytes32: string) {
        const [decryptedValue] = await this.publicDecrypt([handleBytes32]);
        if (typeof decryptedValue !== "boolean") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected boolean`,
          );
        }

        return decryptedValue;
      },
      async userDecryptEuint(
        _fhevmType,
        handleBytes32: string,
        contractAddress: string,
      ) {
        const clearTextHex = await queryHandleClearTextHex(
          hardhatRuntimeEnvironment,
          contractAddress,
          handleBytes32,
        );
        return BigInt(clearTextHex);
      },
      async publicDecryptEuint(
        _fhevmType,
        handleBytes32: string,
      ) {
        const [decryptedValue] = await this.publicDecrypt([handleBytes32]);
        if (typeof decryptedValue !== "bigint") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected bigint`,
          );
        }

        return decryptedValue;
      },
      async userDecryptEaddress(
        handleBytes32: string,
        contractAddress: string,
        _user,
        _options,
      ) {
        const normalizedHandleBytes32 = normalizeHandleBytes32Hex(handleBytes32);
        const clearTextHex = await queryHandleClearTextHex(
          hardhatRuntimeEnvironment,
          contractAddress,
          normalizedHandleBytes32,
        );
        const decryptedValue = toPublicDecryptScalar(
          normalizedHandleBytes32,
          clearTextHex,
        );
        if (typeof decryptedValue !== "string") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected string`,
          );
        }

        return decryptedValue;
      },
      async publicDecryptEaddress(handleBytes32: string) {
        const [decryptedValue] = await this.publicDecrypt([handleBytes32]);
        if (typeof decryptedValue !== "string") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected string`,
          );
        }

        return decryptedValue;
      },
    };
  }
}
