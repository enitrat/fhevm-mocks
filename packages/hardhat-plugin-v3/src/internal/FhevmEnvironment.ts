import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import {
  FhevmHandleCoder,
  getCoprocessorConfig as readCoprocessorConfig,
} from "@fhevm/mock-utils";
import type { CoprocessorConfig, MinimalProvider } from "@fhevm/mock-utils";
import { Interface, ZeroAddress } from "ethers";

import { HardhatFhevmError } from "../error.js";
import type {
  HardhatFhevmRuntimeDebugger,
  HardhatFhevmRuntimeEnvironment,
} from "../types.js";
import constants from "./constants.js";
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
        return ZERO_ADDRESS;
      },
      async publicDecryptEaddress() {
        return ZERO_ADDRESS;
      },
    };
  }
}
