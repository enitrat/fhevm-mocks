import {
  isFhevmEaddress,
  isFhevmEbool,
  isFhevmEuint,
  tryParseFhevmType,
  type FhevmTypeEuint,
} from "@fhevm/mock-utils";

import { HardhatFhevmError } from "../../../error.js";

export function requireTaskOption(
  value: string | undefined,
  optionName: string,
): string {
  if (value === undefined) {
    throw new HardhatFhevmError(`Missing required option '--${optionName}'.`);
  }

  return value;
}

type DecryptTypeHandlers<Result> = {
  readonly onEuint: (fhevmType: FhevmTypeEuint) => Promise<Result>;
  readonly onEbool: () => Promise<Result>;
  readonly onEaddress: () => Promise<Result>;
};

export async function dispatchDecryptByType<Result>(
  typeName: string,
  handlers: DecryptTypeHandlers<Result>,
): Promise<Result> {
  const fhevmType = tryParseFhevmType(typeName);
  if (fhevmType === undefined) {
    throw new HardhatFhevmError(`Unknown FHE type '${typeName}'.`);
  }

  if (isFhevmEuint(fhevmType)) {
    return handlers["onEuint"](fhevmType);
  }

  if (isFhevmEbool(fhevmType)) {
    return handlers["onEbool"]();
  }

  if (isFhevmEaddress(fhevmType)) {
    return handlers["onEaddress"]();
  }

  throw new HardhatFhevmError(`Unsupported FHE type '${typeName}'.`);
}
