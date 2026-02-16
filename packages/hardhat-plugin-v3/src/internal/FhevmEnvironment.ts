import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import {
  contracts,
  FhevmHandleCoder,
  FhevmHandle,
  FhevmType,
  FhevmDBMap,
  getFhevmTypeInfo,
  getCoprocessorConfig as readCoprocessorConfig,
  MockCoprocessor,
  MockFhevmInstance,
  MockRelayerEncryptedInput,
  minimalProviderSend,
  parseCoprocessorEventsFromLogs,
  relayer,
} from "@fhevm/mock-utils";
import type {
  CoprocessorConfig,
  FhevmTypeEuint,
  MinimalProvider,
} from "@fhevm/mock-utils";
import {
  BrowserProvider,
  Contract,
  Interface,
  ZeroAddress,
  getAddress,
  hexlify,
  isAddress,
} from "ethers";
import type { InterfaceAbi } from "ethers";

import { HardhatFhevmError } from "../error.js";
import type {
  FhevmScalar,
  HardhatFhevmRuntimeDebugger,
  HardhatFhevmRuntimeEnvironment,
  HardhatFhevmUserContext,
  HardhatFhevmUserDecryptHandleContractPair,
  HardhatFhevmUserDecryptRequest,
} from "../types.js";
import constants from "./constants.js";
import { toEip1193Provider } from "./eip1193-provider.js";
import { getActiveMockCoprocessor } from "./mock-coprocessor-context.js";
import { getLatestProvider } from "./provider-context.js";
import { computeAndPersistInputProof } from "./relayer-input-proof.js";
import {
  isRecord,
  parseNonNegativeSafeInteger,
} from "./type-guards.js";

const ZERO_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

type BufferedEncryptedInputOperation =
  | { readonly kind: "add8"; readonly value: number | bigint }
  | { readonly kind: "add16"; readonly value: number | bigint }
  | { readonly kind: "add32"; readonly value: number | bigint }
  | { readonly kind: "add64"; readonly value: number | bigint }
  | { readonly kind: "add128"; readonly value: number | bigint }
  | { readonly kind: "add256"; readonly value: number | bigint }
  | { readonly kind: "addBool"; readonly value: number | bigint | boolean }
  | { readonly kind: "addAddress"; readonly value: string };

type BufferedEncryptedInputBuilder = {
  add8(value: number | bigint): BufferedEncryptedInputBuilder;
  add16(value: number | bigint): BufferedEncryptedInputBuilder;
  add32(value: number | bigint): BufferedEncryptedInputBuilder;
  add64(value: number | bigint): BufferedEncryptedInputBuilder;
  add128(value: number | bigint): BufferedEncryptedInputBuilder;
  add256(value: number | bigint): BufferedEncryptedInputBuilder;
  addBool(value: number | bigint | boolean): BufferedEncryptedInputBuilder;
  addAddress(value: string): BufferedEncryptedInputBuilder;
  encrypt(): Promise<{
    readonly handles: readonly Uint8Array[];
    readonly inputProof: Uint8Array;
  }>;
};

function isUserDecryptHandleContractPair(
  value: unknown,
): value is HardhatFhevmUserDecryptHandleContractPair {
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

async function withProviderConnection<Result>(
  run: (provider: MinimalProvider) => Promise<Result>,
): Promise<Result> {
  const latestProvider = getLatestProvider();
  if (latestProvider === undefined) {
    throw new HardhatFhevmError(
      "Unable to access a network provider for fhevm operations. Use fhevm from an active network connection returned by network.connect().",
    );
  }

  return run(latestProvider);
}

async function loadCoprocessorConfigOrThrow(
  contractAddress: string,
): Promise<CoprocessorConfig> {
  return withProviderConnection(async (provider) =>
    readCoprocessorConfig(provider, contractAddress),
  );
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

function toFhevmEip1193Provider(provider: MinimalProvider) {
  return toEip1193Provider(provider, {
    operationName: "fhevm decrypt operations",
  });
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

  return withProviderConnection(async (provider) => {
    const coprocessorConfig = await readCoprocessorConfig(provider, contractAddress);
    if (isCoprocessorUninitialized(coprocessorConfig)) {
      throw new HardhatFhevmError(
        createCoprocessorInitializationErrorMessage(contractAddress),
      );
    }

    const eip1193Provider = toFhevmEip1193Provider(provider);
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

function assertHandleType(
  expectedType: FhevmType,
  handleBytes32Hex: string,
): void {
  const actualType = FhevmHandle.fromBytes32Hex(handleBytes32Hex)["fhevmType"];
  if (actualType === expectedType) {
    return;
  }

  const expectedTypeName = getFhevmTypeInfo(expectedType)["name"];
  const actualTypeName = getFhevmTypeInfo(actualType)["name"];
  throw new HardhatFhevmError(
    `Unexpected encrypted handle type for '${handleBytes32Hex}', expected ${expectedTypeName} but got ${actualTypeName}`,
  );
}

function normalizeContractAddress(contractAddress: string): string {
  if (isAddress(contractAddress) === false) {
    throw new HardhatFhevmError(
      `Invalid contract address '${contractAddress}'`,
    );
  }

  return getAddress(contractAddress);
}

async function normalizeUserAddress(
  user: HardhatFhevmUserContext,
): Promise<string> {
  if (typeof user === "string") {
    if (isAddress(user) === false) {
      throw new HardhatFhevmError(`Invalid user address '${user}'`);
    }

    return getAddress(user);
  }

  return getAddress(await user.getAddress());
}

function assertEuintHandleType(
  fhevmType: FhevmTypeEuint,
  handleBytes32Hex: string,
): void {
  assertHandleType(fhevmType, handleBytes32Hex);
}

function assertUserDecryptContractAddressListed(
  contractAddress: string,
  contractAddresses: ReadonlySet<string>,
  handleBytes32Hex: string,
): void {
  if (contractAddresses.has(contractAddress)) {
    return;
  }

  throw new HardhatFhevmError(
    `Invalid user decrypt contract address '${contractAddress}' for handle '${handleBytes32Hex}': address is not listed in contractAddresses`,
  );
}

async function assertMockUserDecryptAclPermissions(
  contractAddress: string,
  handleBytes32Hex: string,
  userAddress: string,
): Promise<void> {
  if (getActiveMockCoprocessor() === undefined) {
    return;
  }

  await withProviderConnection(async (provider) => {
    const coprocessorConfig = await readCoprocessorConfig(
      provider,
      contractAddress,
    );
    if (isCoprocessorUninitialized(coprocessorConfig)) {
      throw new HardhatFhevmError(
        createCoprocessorInitializationErrorMessage(contractAddress),
      );
    }

    const readonlyProvider = new BrowserProvider(
      toFhevmEip1193Provider(provider),
    );

    try {
      await MockFhevmInstance.verifyUserACLPermissions(
        readonlyProvider,
        getAddress(coprocessorConfig["ACLAddress"]),
        [
          {
            handle: handleBytes32Hex,
            contractAddress,
          },
        ],
        userAddress,
      );
    } catch (error) {
      const parentError = error instanceof Error ? error : undefined;
      throw new HardhatFhevmError(
        `User decrypt ACL check failed for handle '${handleBytes32Hex}'`,
        parentError,
      );
    }
  });
}

function createRelayerInputProofProvider(
  provider: MinimalProvider,
  activeMockCoprocessor: MockCoprocessor | undefined,
): MinimalProvider {
  const eip1193Provider = toFhevmEip1193Provider(provider);
  if (activeMockCoprocessor === undefined) {
    return {
      request: async (args) => eip1193Provider.request(args),
    };
  }

  return {
    request: async (args) => {
      if (args["method"] !== relayer.RELAYER_V1_INPUT_PROOF) {
        return eip1193Provider.request(args);
      }

      const params = args["params"];
      if (Array.isArray(params) === false) {
        throw new HardhatFhevmError(
          "Expected relayer input-proof params array",
        );
      }

      const payloadCandidate = params[0];
      if (payloadCandidate === undefined) {
        throw new HardhatFhevmError(
          "Expected relayer input-proof payload",
        );
      }

      relayer.assertIsMockRelayerV1InputProofPayload(payloadCandidate);
      const payload = payloadCandidate;
      const response = await computeAndPersistInputProof(
        activeMockCoprocessor,
        payload,
        {
          chainIdLabel: "relayer input-proof contract chainId",
        },
      );

      return response;
    },
  };
}

function applyBufferedEncryptedInputOperation(
  encryptedInput: MockRelayerEncryptedInput,
  operation: BufferedEncryptedInputOperation,
): void {
  switch (operation["kind"]) {
    case "add8":
      encryptedInput.add8(operation["value"]);
      break;
    case "add16":
      encryptedInput.add16(operation["value"]);
      break;
    case "add32":
      encryptedInput.add32(operation["value"]);
      break;
    case "add64":
      encryptedInput.add64(operation["value"]);
      break;
    case "add128":
      encryptedInput.add128(operation["value"]);
      break;
    case "add256":
      encryptedInput.add256(operation["value"]);
      break;
    case "addBool":
      encryptedInput.addBool(operation["value"]);
      break;
    case "addAddress":
      encryptedInput.addAddress(operation["value"]);
      break;
    default:
      assertNeverBufferedEncryptedInputOperation(operation);
  }
}

function assertNeverBufferedEncryptedInputOperation(operation: never): never {
  throw new HardhatFhevmError(
    `Unsupported buffered encrypted input operation: ${String(operation)}`,
  );
}

async function encryptBufferedInputValues(
  contractAddress: string,
  userAddress: string,
  operations: readonly BufferedEncryptedInputOperation[],
): Promise<{
  readonly handles: readonly Uint8Array[];
  readonly inputProof: Uint8Array;
}> {
  return withProviderConnection(async (provider) => {
    const eip1193Provider = toFhevmEip1193Provider(provider);
    const readonlyProvider = new BrowserProvider(eip1193Provider);
    const signer = await readonlyProvider.getSigner(0);

    const coprocessorConfig = await readCoprocessorConfig(provider, contractAddress);
    if (isCoprocessorUninitialized(coprocessorConfig)) {
      throw new HardhatFhevmError(
        createCoprocessorInitializationErrorMessage(contractAddress),
      );
    }

    const chainId = parseNonNegativeSafeInteger(
      await minimalProviderSend(provider, "eth_chainId", []),
      "chainId",
    );
    const coprocessorAddress = getAddress(
      coprocessorConfig["CoprocessorAddress"],
    ) as `0x${string}`;
    const aclAddress = getAddress(coprocessorConfig["ACLAddress"]);
    const inputVerifierAddress = await resolveInputVerifierAddress(
      readonlyProvider,
      coprocessorAddress,
    );

    const inputVerifier = await contracts.InputVerifier.create(
      readonlyProvider,
      inputVerifierAddress,
      undefined,
      {
        signers: [signer],
      },
    );
    const relayerProvider = createRelayerInputProofProvider(
      provider,
      getActiveMockCoprocessor(),
    );

    const encryptedInput = new MockRelayerEncryptedInput(
      relayerProvider,
      chainId,
      contractAddress,
      userAddress,
      aclAddress,
      inputVerifier,
    );
    for (const operation of operations) {
      applyBufferedEncryptedInputOperation(encryptedInput, operation);
    }

    return encryptedInput.encrypt();
  });
}

async function queryHandlesClearTextHex(
  handlesBytes32: readonly string[],
): Promise<readonly string[]> {
  if (handlesBytes32.length === 0) {
    return [];
  }

  const activeMockCoprocessor = getActiveMockCoprocessor();
  if (activeMockCoprocessor !== undefined) {
    return activeMockCoprocessor.queryHandlesBytes32AsHex([...handlesBytes32]);
  }

  return withProviderConnection(async (provider) => {
    const eip1193Provider = toFhevmEip1193Provider(provider);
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

function tryReadContractArtifactFromPath(
  artifactPath: string,
): { readonly contractName: string; readonly contractInterface: Interface } | undefined {
  let artifactData: unknown;
  try {
    artifactData = JSON.parse(readFileSync(artifactPath, "utf8"));
  } catch {
    return undefined;
  }

  if (isRecord(artifactData) === false) {
    return undefined;
  }

  const contractAbi = artifactData["abi"];
  const artifactContractName = artifactData["contractName"];
  if (
    Array.isArray(contractAbi) === false ||
    typeof artifactContractName !== "string"
  ) {
    return undefined;
  }

  return {
    contractName: artifactContractName,
    contractInterface: new Interface(contractAbi as InterfaceAbi),
  };
}

function findContractInterfaceInArtifacts(
  artifactsDirectory: string,
  contractName: string,
): Interface | undefined {
  const directoriesToScan = [artifactsDirectory];

  while (directoriesToScan.length > 0) {
    const currentDirectory = directoriesToScan.pop();
    if (currentDirectory === undefined) {
      continue;
    }

    let directoryEntries: ReturnType<typeof readdirSync>;
    try {
      directoryEntries = readdirSync(currentDirectory, {
        withFileTypes: true,
      });
    } catch {
      continue;
    }

    for (const entry of directoryEntries) {
      if (entry.name === "build-info") {
        continue;
      }

      const entryPath = join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        directoriesToScan.push(entryPath);
        continue;
      }

      if (entry.isFile() === false || entry.name.endsWith(".json") === false) {
        continue;
      }

      const contractArtifact = tryReadContractArtifactFromPath(entryPath);
      if (contractArtifact === undefined) {
        continue;
      }

      const artifactContractName = contractArtifact["contractName"];
      if (artifactContractName !== contractName) {
        continue;
      }

      return contractArtifact["contractInterface"];
    }
  }

  return undefined;
}

export class FhevmEnvironment {
  public readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;

  public async handleEvmRevert(newBlockNumber: number): Promise<void> {
    const activeMockCoprocessor = getActiveMockCoprocessor();
    if (activeMockCoprocessor === undefined) {
      throw new HardhatFhevmError(
        "Unable to synchronize evm_revert: mock coprocessor is not initialized",
      );
    }

    await activeMockCoprocessor.handleEvmRevert(newBlockNumber);
  }

  public constructor(hardhatRuntimeEnvironment: HardhatRuntimeEnvironment) {
    const contractInterfacesByName = new Map<string, Interface>();
    const resolveContractInterface = (contractName: string): Interface | undefined => {
      const cachedInterface = contractInterfacesByName.get(contractName);
      if (cachedInterface !== undefined) {
        return cachedInterface;
      }

      const artifactsDirectory =
        hardhatRuntimeEnvironment.config["paths"]?.["artifacts"];
      if (typeof artifactsDirectory !== "string" || artifactsDirectory.length === 0) {
        return undefined;
      }

      const contractInterface = findContractInterfaceInArtifacts(
        artifactsDirectory,
        contractName,
      );
      if (contractInterface === undefined) {
        return undefined;
      }

      contractInterfacesByName.set(contractName, contractInterface);
      return contractInterface;
    };

    const debuggerApi: HardhatFhevmRuntimeDebugger = {
      createHandleCoder() {
        return new FhevmHandleCoder(ZeroAddress, 31337);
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
        return ZeroAddress as `0x${string}`;
      },
    };

    const externalFhevmApi: HardhatFhevmRuntimeEnvironment = {
      isMock: true,
      debugger: debuggerApi,
      parseCoprocessorEvents(logs) {
        if (logs === undefined || logs === null) {
          return parseCoprocessorEventsFromLogs(logs);
        }

        return parseCoprocessorEventsFromLogs([...logs]);
      },
      computeTransactionHCU(_transactionReceipt) {
        // Mock mode doesn't model HCU metering yet. Keep API compatibility by
        // returning a zero-cost placeholder.
        return {
          totalCost: 0n,
        };
      },
      async assertCoprocessorInitialized(contractAddress: string, contractName?: string) {
        const coprocessorConfig = await loadCoprocessorConfigOrThrow(contractAddress);
        if (isCoprocessorUninitialized(coprocessorConfig)) {
          throw new HardhatFhevmError(
            createCoprocessorInitializationErrorMessage(contractAddress, contractName),
          );
        }
      },
      async getCoprocessorConfig(contractAddress: string) {
        return loadCoprocessorConfigOrThrow(contractAddress);
      },
      async getRelayerMetadata() {
        return {
          version: "0.0.0",
          chainId: 31337,
          gatewayChainId: 31337,
          ACLAddress: ZeroAddress,
          CoprocessorAddress: ZeroAddress,
          KMSVerifierAddress: ZeroAddress,
          InputVerifierAddress: ZeroAddress,
          relayerSignerAddress: ZeroAddress,
        };
      },
      revertedWithCustomErrorArgs(contractName: string, customErrorName: string) {
        const contractInterface = resolveContractInterface(contractName);
        if (contractInterface === undefined) {
          throw new HardhatFhevmError(
            `Unable to resolve contract interface for '${contractName}'. Ensure the contract artifact exists before calling revertedWithCustomErrorArgs().`,
          );
        }

        return [{ interface: contractInterface }, customErrorName] as const;
      },
      async tryParseFhevmError() {
        return undefined;
      },
      createEncryptedInput(contractAddress: string, userAddress: string) {
        if (isAddress(contractAddress) === false) {
          throw new HardhatFhevmError(
            `createEncryptedInput: the 'contractAddress' argument is not a valid address. Expecting a valid string address. Got '${contractAddress}' instead.`,
          );
        }
        if (isAddress(userAddress) === false) {
          throw new HardhatFhevmError(
            `createEncryptedInput: the 'userAddress' argument is not a valid address. Expecting a valid string address. Got '${userAddress}' instead.`,
          );
        }

        const normalizedContractAddress = getAddress(contractAddress);
        const normalizedUserAddress = getAddress(userAddress);
        const operations: BufferedEncryptedInputOperation[] = [];

        const encryptedInputBuilder: BufferedEncryptedInputBuilder = {
          add8(value) {
            operations.push({
              kind: "add8",
              value,
            });
            return encryptedInputBuilder;
          },
          add16(value) {
            operations.push({
              kind: "add16",
              value,
            });
            return encryptedInputBuilder;
          },
          add32(value) {
            operations.push({
              kind: "add32",
              value,
            });
            return encryptedInputBuilder;
          },
          add64(value) {
            operations.push({
              kind: "add64",
              value,
            });
            return encryptedInputBuilder;
          },
          add128(value) {
            operations.push({
              kind: "add128",
              value,
            });
            return encryptedInputBuilder;
          },
          add256(value) {
            operations.push({
              kind: "add256",
              value,
            });
            return encryptedInputBuilder;
          },
          addBool(value) {
            operations.push({
              kind: "addBool",
              value,
            });
            return encryptedInputBuilder;
          },
          addAddress(value) {
            operations.push({
              kind: "addAddress",
              value,
            });
            return encryptedInputBuilder;
          },
          async encrypt() {
            return encryptBufferedInputValues(
              normalizedContractAddress,
              normalizedUserAddress,
              operations,
            );
          },
        };

        return encryptedInputBuilder;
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
        userDecryptRequest: HardhatFhevmUserDecryptRequest,
      ) {
        const decryptedResults: Record<string, FhevmScalar> = {};
        const normalizedUserAddress = await normalizeUserAddress(
          userDecryptRequest["userAddress"],
        );
        const normalizedContractAddresses = new Set(
          userDecryptRequest["contractAddresses"].map((contractAddress) =>
            normalizeContractAddress(contractAddress),
          ),
        );
        const handles = userDecryptRequest["handles"];

        for (const [index, handleContractPair] of handles.entries()) {
          if (isUserDecryptHandleContractPair(handleContractPair) === false) {
            throw new HardhatFhevmError(
              `Invalid user decrypt handle entry at index ${index}`,
            );
          }

          const normalizedHandleBytes32 = normalizeHandleBytes32Hex(
            handleContractPair["handle"],
          );
          const normalizedContractAddress = normalizeContractAddress(
            handleContractPair["contractAddress"],
          );
          assertUserDecryptContractAddressListed(
            normalizedContractAddress,
            normalizedContractAddresses,
            normalizedHandleBytes32,
          );
          await assertMockUserDecryptAclPermissions(
            normalizedContractAddress,
            normalizedHandleBytes32,
            normalizedUserAddress,
          );
          const clearTextHex = await queryHandleClearTextHex(
            normalizedContractAddress,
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
        const clearTextHexValues = await queryHandlesClearTextHex(handlesBytes32);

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
        user,
        _options,
      ) {
        const normalizedHandleBytes32 = normalizeHandleBytes32Hex(handleBytes32);
        assertHandleType(FhevmType.ebool, normalizedHandleBytes32);
        const normalizedContractAddress = normalizeContractAddress(
          contractAddress,
        );
        const normalizedUserAddress = await normalizeUserAddress(user);
        await assertMockUserDecryptAclPermissions(
          normalizedContractAddress,
          normalizedHandleBytes32,
          normalizedUserAddress,
        );
        const clearTextHex = await queryHandleClearTextHex(
          normalizedContractAddress,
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
        const decryptedValue = await decryptSinglePublicHandle(handleBytes32);
        if (typeof decryptedValue !== "boolean") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected boolean`,
          );
        }

        return decryptedValue;
      },
      async userDecryptEuint(
        fhevmType,
        handleBytes32: string,
        contractAddress: string,
        user,
        _options,
      ) {
        const normalizedHandleBytes32 = normalizeHandleBytes32Hex(handleBytes32);
        assertEuintHandleType(fhevmType, normalizedHandleBytes32);

        const normalizedContractAddress = normalizeContractAddress(
          contractAddress,
        );
        const normalizedUserAddress = await normalizeUserAddress(user);
        await assertMockUserDecryptAclPermissions(
          normalizedContractAddress,
          normalizedHandleBytes32,
          normalizedUserAddress,
        );

        const clearTextHex = await queryHandleClearTextHex(
          normalizedContractAddress,
          normalizedHandleBytes32,
        );
        const decryptedValue = toPublicDecryptScalar(
          normalizedHandleBytes32,
          clearTextHex,
        );
        if (typeof decryptedValue !== "bigint") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected bigint`,
          );
        }

        return decryptedValue;
      },
      async publicDecryptEuint(
        _fhevmType,
        handleBytes32: string,
      ) {
        const decryptedValue = await decryptSinglePublicHandle(handleBytes32);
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
        user,
        _options,
      ) {
        const normalizedHandleBytes32 = normalizeHandleBytes32Hex(handleBytes32);
        assertHandleType(FhevmType.eaddress, normalizedHandleBytes32);
        const normalizedContractAddress = normalizeContractAddress(
          contractAddress,
        );
        const normalizedUserAddress = await normalizeUserAddress(user);
        await assertMockUserDecryptAclPermissions(
          normalizedContractAddress,
          normalizedHandleBytes32,
          normalizedUserAddress,
        );
        const clearTextHex = await queryHandleClearTextHex(
          normalizedContractAddress,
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
        const decryptedValue = await decryptSinglePublicHandle(handleBytes32);
        if (typeof decryptedValue !== "string") {
          throw new HardhatFhevmError(
            `Unexpected decrypted value type for handle '${handleBytes32}', expected string`,
          );
        }

        return decryptedValue;
      },
    };

    async function decryptSinglePublicHandle(
      handleBytes32: string,
    ): Promise<FhevmScalar> {
      const publicDecryptValues = await externalFhevmApi.publicDecrypt([
        handleBytes32,
      ]);
      const decryptedValue = publicDecryptValues[0];
      if (decryptedValue === undefined) {
        throw new HardhatFhevmError(
          "Encountered unexpected decrypted handle index mismatch",
        );
      }

      return decryptedValue;
    }

    this.externalFhevmApi = externalFhevmApi;
  }
}
