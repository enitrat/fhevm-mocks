import { HardhatError } from "@nomicfoundation/hardhat-errors";
import type {
  HardhatRuntimeEnvironmentHooks,
  HookContext,
} from "hardhat/types/hooks";
import type { HardhatRuntimeEnvironment } from "hardhat/types/hre";
import type { HardhatFhevmRuntimeEnvironment } from "../../types.js";

export interface FhevmEnvironmentLike {
  readonly externalFhevmAPI: HardhatFhevmRuntimeEnvironment;
}

type FhevmEnvironmentConstructor = new (
  hre: HardhatRuntimeEnvironment,
) => FhevmEnvironmentLike;

type LoadFhevmEnvironmentModule = () => Promise<unknown>;

type LoadFhevmEnvironmentConstructor = () => Promise<FhevmEnvironmentConstructor>;

type FhevmEnvironmentModule = {
  readonly FhevmEnvironment: FhevmEnvironmentConstructor;
};

export const fhevmContext: {
  fhevmEnv: FhevmEnvironmentLike | undefined;
  get: () => FhevmEnvironmentLike;
} = {
  fhevmEnv: undefined,
  get: () => {
    const fhevmEnvironment = fhevmContext["fhevmEnv"];
    if (fhevmEnvironment === undefined) {
      throw new HardhatError(
        HardhatError.ERRORS.CORE.INTERNAL.ASSERTION_ERROR,
        {
          message: "Unable to initialize HardhatFhevmRuntimeEnvironment",
        },
      );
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

    fhevmContext["fhevmEnv"] = fhevmEnvironment;
    hre["fhevm"] = fhevmContext["get"]()["externalFhevmAPI"];
  };
}

export async function loadFhevmEnvironment(
  loadModule: LoadFhevmEnvironmentModule = importFhevmEnvironmentModule,
): Promise<FhevmEnvironmentConstructor> {
  const moduleValue: unknown = await loadModule();

  if (!isFhevmEnvironmentModule(moduleValue)) {
    throw new HardhatError(
      HardhatError.ERRORS.CORE.INTERNAL.ASSERTION_ERROR,
      {
        message: "Expected ../FhevmEnvironment.js to export FhevmEnvironment",
      },
    );
  }

  return moduleValue["FhevmEnvironment"];
}

export function isFhevmEnvironmentModule(
  moduleValue: unknown,
): moduleValue is FhevmEnvironmentModule {
  if (typeof moduleValue !== "object" || moduleValue === null) {
    return false;
  }

  const moduleRecord = moduleValue as Record<string, unknown>;
  const fhevmEnvironmentExport = moduleRecord["FhevmEnvironment"];
  return typeof fhevmEnvironmentExport === "function";
}
