import { HardhatError } from "@nomicfoundation/hardhat-errors";
import type {
  HardhatRuntimeEnvironmentHooks,
  HookContext,
} from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import type { HardhatFhevmRuntimeEnvironment } from "../../types.js";

export interface FhevmEnvironmentLike {
  readonly externalFhevmApi: HardhatFhevmRuntimeEnvironment;
  handleEvmRevert?(newBlockNumber: number): Promise<void>;
}

type FhevmEnvironmentConstructor = new (
  hre: HardhatRuntimeEnvironment,
) => FhevmEnvironmentLike;

type LoadFhevmEnvironmentModule = () => Promise<unknown>;

type LoadFhevmEnvironmentConstructor = () => Promise<FhevmEnvironmentConstructor>;

type FhevmEnvironmentModule = {
  readonly FhevmEnvironment: FhevmEnvironmentConstructor;
};

const UNINITIALIZED_FHEVM_ENVIRONMENT_MESSAGE =
  "Unable to initialize HardhatFhevmRuntimeEnvironment" as const;
const INVALID_FHEVM_ENVIRONMENT_EXPORT_MESSAGE =
  "Expected ../FhevmEnvironment.js to export FhevmEnvironment" as const;

function createAssertionError(message: string): HardhatError {
  return new HardhatError(HardhatError.ERRORS.CORE.INTERNAL.ASSERTION_ERROR, {
    message,
  });
}

export const fhevmContext: {
  fhevmEnv: FhevmEnvironmentLike | undefined;
  get: () => FhevmEnvironmentLike;
} = {
  fhevmEnv: undefined,
  get: () => {
    const fhevmEnvironment = fhevmContext["fhevmEnv"];
    if (fhevmEnvironment === undefined) {
      throw createAssertionError(UNINITIALIZED_FHEVM_ENVIRONMENT_MESSAGE);
    }

    return fhevmEnvironment;
  },
};

const FHEVM_ENVIRONMENT_MODULE_PATH = "../FhevmEnvironment.js";
const importFhevmEnvironmentModule: LoadFhevmEnvironmentModule = async () =>
  import(FHEVM_ENVIRONMENT_MODULE_PATH);

export default async function hreHookHandlersFactory(): Promise<
  Partial<HardhatRuntimeEnvironmentHooks>
> {
  return {
    created,
  };
}

export const created: HardhatRuntimeEnvironmentHooks["created"] =
  createCreatedHookHandler(loadFhevmEnvironment);

export function createCreatedHookHandler(
  loadFhevmEnvironmentConstructor: LoadFhevmEnvironmentConstructor,
): HardhatRuntimeEnvironmentHooks["created"] {
  return async (
    _context: HookContext,
    hre: HardhatRuntimeEnvironment,
  ): Promise<void> => {
    const FhevmEnvironment = await loadFhevmEnvironmentConstructor();
    const fhevmEnvironment = new FhevmEnvironment(hre);
    const externalFhevmApi = fhevmEnvironment["externalFhevmApi"];

    fhevmContext["fhevmEnv"] = fhevmEnvironment;
    hre["fhevm"] = externalFhevmApi;
  };
}

export async function loadFhevmEnvironment(
  loadModule: LoadFhevmEnvironmentModule = importFhevmEnvironmentModule,
): Promise<FhevmEnvironmentConstructor> {
  const moduleValue: unknown = await loadModule();

  if (!isFhevmEnvironmentModule(moduleValue)) {
    throw createAssertionError(INVALID_FHEVM_ENVIRONMENT_EXPORT_MESSAGE);
  }

  return moduleValue["FhevmEnvironment"];
}

export function isFhevmEnvironmentModule(
  moduleValue: unknown,
): moduleValue is FhevmEnvironmentModule {
  if (
    typeof moduleValue !== "object" ||
    moduleValue === null ||
    ("FhevmEnvironment" in moduleValue) === false
  ) {
    return false;
  }

  const fhevmEnvironmentExport = moduleValue["FhevmEnvironment"];
  return typeof fhevmEnvironmentExport === "function";
}
