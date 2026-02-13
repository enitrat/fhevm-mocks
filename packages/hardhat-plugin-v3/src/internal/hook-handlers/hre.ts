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

type FhevmEnvironmentModule = {
  readonly FhevmEnvironment: FhevmEnvironmentConstructor;
};

export const fhevmContext: {
  fhevmEnv: FhevmEnvironmentLike | undefined;
} = {
  fhevmEnv: undefined,
};

const FHEVM_ENVIRONMENT_MODULE_PATH = "../FhevmEnvironment.js";

export default async function hreHookHandlersFactory(): Promise<
  Partial<HardhatRuntimeEnvironmentHooks>
> {
  return {
    created,
  };
}

export async function created(
  context: HookContext,
  hre: HardhatRuntimeEnvironment,
  loadFhevmEnvironmentConstructor: () => Promise<FhevmEnvironmentConstructor> = loadFhevmEnvironment,
): Promise<void> {
  void context;

  const FhevmEnvironment = await loadFhevmEnvironmentConstructor();
  const fhevmEnvironment = new FhevmEnvironment(hre);

  fhevmContext["fhevmEnv"] = fhevmEnvironment;

  hre["fhevm"] = fhevmEnvironment["externalFhevmAPI"];
}

async function loadFhevmEnvironment(): Promise<FhevmEnvironmentConstructor> {
  const moduleValue: unknown = await import(FHEVM_ENVIRONMENT_MODULE_PATH);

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

function isFhevmEnvironmentModule(
  moduleValue: unknown,
): moduleValue is FhevmEnvironmentModule {
  if (typeof moduleValue !== "object" || moduleValue === null) {
    return false;
  }

  const fhevmEnvironmentExport = Reflect.get(moduleValue, "FhevmEnvironment");
  return typeof fhevmEnvironmentExport === "function";
}
