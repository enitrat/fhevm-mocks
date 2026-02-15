import {
  FhevmDBMap,
  MockCoprocessor,
  minimalProviderSend,
  setInitializableStorage,
  setOwnableStorage,
  type MinimalProvider,
} from "@fhevm/mock-utils";
import aclArtifactJson from "@fhevm/host-contracts/artifacts/contracts/ACL.sol/ACL.json" with { type: "json" };
import fhevmExecutorArtifactJson from "@fhevm/host-contracts/artifacts/contracts/FHEVMExecutor.sol/FHEVMExecutor.json" with { type: "json" };
import hcuLimitArtifactJson from "@fhevm/host-contracts/artifacts/contracts/HCULimit.sol/HCULimit.json" with { type: "json" };
import inputVerifierArtifactJson from "@fhevm/host-contracts/artifacts/contracts/InputVerifier.sol/InputVerifier.json" with { type: "json" };
import {
  BrowserProvider,
  Contract,
  getAddress,
  isAddress,
  type ContractRunner,
  type InterfaceAbi,
} from "ethers";

import { HardhatFhevmError } from "../error.js";
import constants from "./constants.js";
import { setActiveMockCoprocessor } from "./mock-coprocessor-context.js";
import {
  isRecord,
  parseNonNegativeSafeIntegerOrUndefined,
} from "./type-guards.js";

type ContractArtifact = {
  readonly abi: InterfaceAbi;
  readonly deployedBytecode: string;
};

type SignerLike = {
  getAddress(): Promise<string>;
};

type ReadonlyProviderLike<SignerType extends SignerLike = SignerLike> = {
  getSigner(index: number): Promise<SignerType>;
};

type ContractLike = Record<string, unknown>;

type WaitableTransactionLike = {
  wait(): Promise<unknown>;
};

type ContractMethod = (...args: readonly unknown[]) => Promise<unknown>;

type InitializableStorageState = {
  readonly initialized: bigint;
  readonly initializing: boolean;
};

type FhevmDbLike = {
  init(initialBlockNumber: number): Promise<unknown>;
};

type EnsureMockInfrastructureDependencies = {
  readonly getHardhatMetadata: (
    provider: MinimalProvider,
  ) => Promise<unknown>;
  readonly getCodeAt: (
    provider: MinimalProvider,
    address: string,
  ) => Promise<unknown>;
  readonly setCodeAt: (
    provider: MinimalProvider,
    address: string,
    deployedBytecode: string,
  ) => Promise<void>;
  readonly createReadonlyProvider: (
    provider: MinimalProvider,
  ) => ReadonlyProviderLike;
  readonly createContract: (
    address: string,
    abi: InterfaceAbi,
    runner: SignerLike | ReadonlyProviderLike,
  ) => ContractLike;
  readonly setOwnableStorage: (
    provider: MinimalProvider,
    address: string,
    ownerAddress: string,
  ) => Promise<void>;
  readonly setInitializableStorage: (
    provider: MinimalProvider,
    address: string,
    state: InitializableStorageState,
  ) => Promise<void>;
  readonly createFhevmDb: () => FhevmDbLike;
  readonly createMockCoprocessor: (
    provider: ReadonlyProviderLike,
    config: {
      readonly coprocessorContractAddress: string;
      readonly coprocessorSigners: readonly [SignerLike];
      readonly inputVerifierContractAddress: string;
      readonly db: FhevmDbLike;
    },
  ) => Promise<MockCoprocessor>;
  readonly setActiveMockCoprocessor: (
    mockCoprocessor: MockCoprocessor | undefined,
  ) => void;
};

type HardhatMetadata = {
  readonly chainId: number | string | bigint;
  readonly instanceId: string;
};

const ACL_ARTIFACT = asContractArtifact(aclArtifactJson, "ACL");
const FHEVM_EXECUTOR_ARTIFACT = asContractArtifact(
  fhevmExecutorArtifactJson,
  "FHEVMExecutor",
);
const HCU_LIMIT_ARTIFACT = asContractArtifact(hcuLimitArtifactJson, "HCULimit");
const INPUT_VERIFIER_ARTIFACT = asContractArtifact(
  inputVerifierArtifactJson,
  "InputVerifier",
);

const INPUT_VERIFIER_INITIALIZABLE_STORAGE_STATE: InitializableStorageState = {
  initialized: 1n,
  initializing: false,
};

const defaultDependencies: EnsureMockInfrastructureDependencies = {
  async getHardhatMetadata(provider) {
    return minimalProviderSend(provider, "hardhat_metadata", []);
  },
  async getCodeAt(provider, address) {
    return minimalProviderSend(provider, "eth_getCode", [address, "latest"]);
  },
  async setCodeAt(provider, address, deployedBytecode) {
    await minimalProviderSend(provider, "hardhat_setCode", [
      address,
      deployedBytecode,
    ]);
  },
  createReadonlyProvider(provider) {
    return new BrowserProvider(toEip1193Provider(provider));
  },
  createContract(address, abi, runner) {
    return new Contract(
      address,
      abi,
      runner as unknown as ContractRunner,
    ) as unknown as ContractLike;
  },
  setOwnableStorage,
  setInitializableStorage,
  createFhevmDb() {
    return new FhevmDBMap();
  },
  async createMockCoprocessor(provider, config) {
    const mockCoprocessorConfig = {
      coprocessorContractAddress: config["coprocessorContractAddress"],
      coprocessorSigners: [...config["coprocessorSigners"]],
      inputVerifierContractAddress: config["inputVerifierContractAddress"],
      db: config["db"],
    } as unknown as Parameters<typeof MockCoprocessor.create>[1];

    return MockCoprocessor.create(
      provider as unknown as Parameters<typeof MockCoprocessor.create>[0],
      mockCoprocessorConfig,
    );
  },
  setActiveMockCoprocessor,
};

function toEip1193Provider(provider: MinimalProvider): {
  request(requestArguments: {
    readonly method: string;
    readonly params?: readonly unknown[] | object;
  }): Promise<unknown>;
} {
  if ("request" in provider && typeof provider["request"] === "function") {
    return {
      request: async (requestArguments) =>
        provider["request"](requestArguments),
    };
  }

  if ("send" in provider && typeof provider["send"] === "function") {
    return {
      request: async (requestArguments) => {
        const params = requestArguments["params"];
        const normalizedParams = Array.isArray(params)
          ? [...params]
          : params === undefined
            ? []
            : [params];
        return provider["send"](requestArguments["method"], normalizedParams);
      },
    };
  }

  throw new HardhatFhevmError(
    "Expected provider.request(...) or provider.send(...) for mock infrastructure setup",
  );
}

function asContractArtifact(value: unknown, label: string): ContractArtifact {
  if (isRecord(value) === false) {
    throw new HardhatFhevmError(`Expected ${label} artifact object`);
  }

  const abi = value["abi"];
  const deployedBytecode = value["deployedBytecode"];

  if (Array.isArray(abi) === false) {
    throw new HardhatFhevmError(`Expected ${label} artifact ABI array`);
  }

  if (typeof deployedBytecode !== "string") {
    throw new HardhatFhevmError(
      `Expected ${label} artifact deployedBytecode string`,
    );
  }

  return {
    abi: abi as InterfaceAbi,
    deployedBytecode: normalizeBytecode(deployedBytecode),
  };
}

function normalizeBytecode(bytecode: string): string {
  return bytecode.toLowerCase();
}

function isEmptyBytecode(bytecode: string): boolean {
  return /^0x0*$/u.test(bytecode);
}

function assertIsAddress(
  value: unknown,
  label: string,
): asserts value is `0x${string}` {
  if (typeof value !== "string" || isAddress(value) === false) {
    throw new HardhatFhevmError(`Expected ${label} to be an address`);
  }
}

function assertIsString(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string") {
    throw new HardhatFhevmError(`Expected ${label} to be a string`);
  }
}

function assertIsStringArray(
  value: unknown,
  label: string,
): asserts value is readonly string[] {
  if (Array.isArray(value) === false) {
    throw new HardhatFhevmError(`Expected ${label} to be a string array`);
  }

  for (const [index, item] of value.entries()) {
    if (typeof item !== "string") {
      throw new HardhatFhevmError(
        `Expected ${label}[${index}] to be a string`,
      );
    }
  }
}

function getRequiredContractMethod(
  contract: ContractLike,
  methodName: string,
): ContractMethod {
  const method = contract[methodName];
  if (typeof method !== "function") {
    throw new HardhatFhevmError(`Expected contract method ${methodName}`);
  }

  return method as unknown as ContractMethod;
}

async function waitForTransactionReceipt(
  transactionCandidate: unknown,
  label: string,
): Promise<void> {
  if (isRecord(transactionCandidate) === false) {
    throw new HardhatFhevmError(`Expected ${label} object`);
  }

  const wait = transactionCandidate["wait"];
  if (typeof wait !== "function") {
    throw new HardhatFhevmError(`Expected ${label} wait() method`);
  }

  await (wait as WaitableTransactionLike["wait"]).call(transactionCandidate);
}

function parseThreshold(value: unknown): bigint {
  if (typeof value === "bigint") {
    return value;
  }

  if (typeof value === "number" || typeof value === "string") {
    return BigInt(value);
  }

  throw new HardhatFhevmError("Expected InputVerifier threshold value");
}

function isHardhatMetadata(value: unknown): value is HardhatMetadata {
  if (isRecord(value) === false) {
    return false;
  }

  const chainId = value["chainId"];
  const instanceId = value["instanceId"];

  if (
    typeof chainId !== "number" &&
    typeof chainId !== "string" &&
    typeof chainId !== "bigint"
  ) {
    return false;
  }

  return typeof instanceId === "string";
}

function parseHardhatMetadataChainId(
  hardhatMetadata: HardhatMetadata,
): number | undefined {
  return parseNonNegativeSafeIntegerOrUndefined(hardhatMetadata["chainId"]);
}

async function ensureContractBytecode(
  provider: MinimalProvider,
  dependencies: EnsureMockInfrastructureDependencies,
  params: {
    readonly contractName: string;
    readonly contractAddress: string;
    readonly expectedDeployedBytecode: string;
  },
): Promise<void> {
  const codeAtAddress = await dependencies["getCodeAt"](
    provider,
    params["contractAddress"],
  );
  assertIsString(
    codeAtAddress,
    `${params["contractName"]} deployed bytecode response`,
  );

  const normalizedCodeAtAddress = normalizeBytecode(codeAtAddress);
  if (
    normalizedCodeAtAddress ===
    normalizeBytecode(params["expectedDeployedBytecode"])
  ) {
    return;
  }

  if (isEmptyBytecode(normalizedCodeAtAddress) === false) {
    throw new HardhatFhevmError(
      `Unexpected ${params["contractName"]} bytecode at ${params["contractAddress"]}`,
    );
  }

  await dependencies["setCodeAt"](
    provider,
    params["contractAddress"],
    params["expectedDeployedBytecode"],
  );

  const deployedCodeAfterSetCode = await dependencies["getCodeAt"](
    provider,
    params["contractAddress"],
  );
  assertIsString(
    deployedCodeAfterSetCode,
    `${params["contractName"]} deployed bytecode response`,
  );

  if (
    normalizeBytecode(deployedCodeAfterSetCode) !==
    normalizeBytecode(params["expectedDeployedBytecode"])
  ) {
    throw new HardhatFhevmError(
      `Unable to deploy ${params["contractName"]} bytecode at ${params["contractAddress"]}`,
    );
  }
}

async function isInputVerifierConfigured(
  inputVerifierContract: ContractLike,
  ownerAddress: string,
): Promise<boolean> {
  const getThreshold = getRequiredContractMethod(
    inputVerifierContract,
    "getThreshold",
  );
  const getCoprocessorSigners = getRequiredContractMethod(
    inputVerifierContract,
    "getCoprocessorSigners",
  );

  const threshold = parseThreshold(await getThreshold.call(inputVerifierContract));
  if (
    threshold !== BigInt(constants["MOCK_INFRASTRUCTURE"]["INPUT_VERIFIER_THRESHOLD"])
  ) {
    return false;
  }

  const coprocessorSigners = await getCoprocessorSigners.call(
    inputVerifierContract,
  );
  assertIsStringArray(coprocessorSigners, "InputVerifier coprocessor signers");

  const firstSigner = coprocessorSigners[0];
  if (firstSigner === undefined) {
    return false;
  }

  return getAddress(firstSigner) === getAddress(ownerAddress);
}

/**
 * Auto-deploys and initializes local mock FHE infrastructure on Hardhat
 * development connections. Returns `true` when setup was applied, and `false`
 * when the provider is not a local Hardhat mock network.
 */
export async function ensureMockInfrastructure(
  provider: MinimalProvider,
  dependenciesOverrides: Partial<EnsureMockInfrastructureDependencies> = {},
): Promise<boolean> {
  const dependencies: EnsureMockInfrastructureDependencies = {
    ...defaultDependencies,
    ...dependenciesOverrides,
  };

  let hardhatMetadata: unknown;

  try {
    hardhatMetadata = await dependencies["getHardhatMetadata"](provider);
  } catch {
    return false;
  }

  if (isHardhatMetadata(hardhatMetadata) === false) {
    return false;
  }

  const chainId = parseHardhatMetadataChainId(hardhatMetadata);
  if (chainId !== constants["MOCK_INFRASTRUCTURE"]["LOCAL_CHAIN_ID"]) {
    return false;
  }

  const expectedCoprocessorAddress =
    constants["FHEVM_SOLIDITY_PACKAGE"]["LocalConfig"]["CoprocessorAddress"];

  await ensureContractBytecode(provider, dependencies, {
    contractName: "FHEVMExecutor",
    contractAddress: expectedCoprocessorAddress,
    expectedDeployedBytecode: FHEVM_EXECUTOR_ARTIFACT["deployedBytecode"],
  });

  const readonlyProvider = dependencies["createReadonlyProvider"](provider);
  const signer = await readonlyProvider.getSigner(0);
  const signerAddress = getAddress(await signer.getAddress());

  const fhevmExecutorContract = dependencies["createContract"](
    expectedCoprocessorAddress,
    FHEVM_EXECUTOR_ARTIFACT["abi"],
    signer,
  );

  const getAclAddress = getRequiredContractMethod(
    fhevmExecutorContract,
    "getACLAddress",
  );
  const getInputVerifierAddress = getRequiredContractMethod(
    fhevmExecutorContract,
    "getInputVerifierAddress",
  );
  const getHcuLimitAddress = getRequiredContractMethod(
    fhevmExecutorContract,
    "getHCULimitAddress",
  );

  const aclAddress = await getAclAddress.call(fhevmExecutorContract);
  assertIsAddress(aclAddress, "FHEVMExecutor.getACLAddress() result");

  const expectedAclAddress = getAddress(
    constants["FHEVM_SOLIDITY_PACKAGE"]["LocalConfig"]["ACLAddress"],
  );
  if (getAddress(aclAddress) !== expectedAclAddress) {
    throw new HardhatFhevmError(
      `Unexpected ACL address returned by FHEVMExecutor. Got ${aclAddress}, expected ${expectedAclAddress}`,
    );
  }

  const inputVerifierAddress = await getInputVerifierAddress.call(
    fhevmExecutorContract,
  );
  assertIsAddress(
    inputVerifierAddress,
    "FHEVMExecutor.getInputVerifierAddress() result",
  );

  const hcuLimitAddress = await getHcuLimitAddress.call(fhevmExecutorContract);
  assertIsAddress(
    hcuLimitAddress,
    "FHEVMExecutor.getHCULimitAddress() result",
  );

  await ensureContractBytecode(provider, dependencies, {
    contractName: "ACL",
    contractAddress: expectedAclAddress,
    expectedDeployedBytecode: ACL_ARTIFACT["deployedBytecode"],
  });
  await ensureContractBytecode(provider, dependencies, {
    contractName: "InputVerifier",
    contractAddress: inputVerifierAddress,
    expectedDeployedBytecode: INPUT_VERIFIER_ARTIFACT["deployedBytecode"],
  });
  await ensureContractBytecode(provider, dependencies, {
    contractName: "HCULimit",
    contractAddress: hcuLimitAddress,
    expectedDeployedBytecode: HCU_LIMIT_ARTIFACT["deployedBytecode"],
  });

  await dependencies["setOwnableStorage"](
    provider,
    expectedAclAddress,
    signerAddress,
  );

  const inputVerifierContract = dependencies["createContract"](
    inputVerifierAddress,
    INPUT_VERIFIER_ARTIFACT["abi"],
    signer,
  );

  const inputVerifierConfigured = await isInputVerifierConfigured(
    inputVerifierContract,
    signerAddress,
  );

  if (inputVerifierConfigured === false) {
    await dependencies["setInitializableStorage"](
      provider,
      inputVerifierAddress,
      INPUT_VERIFIER_INITIALIZABLE_STORAGE_STATE,
    );

    const initializeFromEmptyProxy = getRequiredContractMethod(
      inputVerifierContract,
      "initializeFromEmptyProxy",
    );
    const initializeTransactionCandidate = await initializeFromEmptyProxy.call(
      inputVerifierContract,
      constants["MOCK_INFRASTRUCTURE"]["INPUT_VERIFICATION_ADDRESS"],
      constants["MOCK_INFRASTRUCTURE"]["GATEWAY_CHAIN_ID"],
      [signerAddress],
      constants["MOCK_INFRASTRUCTURE"]["INPUT_VERIFIER_THRESHOLD"],
    );

    await waitForTransactionReceipt(
      initializeTransactionCandidate,
      "InputVerifier.initializeFromEmptyProxy() transaction response",
    );
  }

  const db = dependencies["createFhevmDb"]();
  await db.init(0);

  const mockCoprocessor = await dependencies["createMockCoprocessor"](
    readonlyProvider,
    {
      coprocessorContractAddress: expectedCoprocessorAddress,
      coprocessorSigners: [signer],
      inputVerifierContractAddress: inputVerifierAddress,
      db,
    },
  );
  dependencies["setActiveMockCoprocessor"](mockCoprocessor);

  return true;
}
