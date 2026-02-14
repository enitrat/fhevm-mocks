import {
  isFhevmEaddress,
  isFhevmEbool,
  isFhevmEuint,
  tryParseFhevmType,
} from "@fhevm/mock-utils";
import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { HardhatFhevmError } from "../../../error.js";

type PublicDecryptTaskArgs = {
  readonly type: string | undefined;
  readonly handle: string | undefined;
};

const publicDecryptTaskAction: NewTaskActionFunction<PublicDecryptTaskArgs> = async (
  publicDecryptTaskArgs,
  hre,
) => {
  const typeName = requireDefinedOption(publicDecryptTaskArgs["type"], "type");
  const handle = requireDefinedOption(publicDecryptTaskArgs["handle"], "handle");

  const fhevmType = tryParseFhevmType(typeName);
  if (fhevmType === undefined) {
    throw new HardhatFhevmError(`Unknown FHE type '${typeName}'.`);
  }

  if (isFhevmEuint(fhevmType)) {
    const clearValue = await hre.fhevm.publicDecryptEuint(fhevmType, handle);
    console.log(clearValue);
    return;
  }

  if (isFhevmEbool(fhevmType)) {
    const clearValue = await hre.fhevm.publicDecryptEbool(handle);
    console.log(clearValue);
    return;
  }

  if (isFhevmEaddress(fhevmType)) {
    const clearValue = await hre.fhevm.publicDecryptEaddress(handle);
    console.log(clearValue);
    return;
  }

  throw new HardhatFhevmError(`Unsupported FHE type '${typeName}'.`);
};

function requireDefinedOption(
  value: string | undefined,
  optionName: string,
): string {
  if (value === undefined) {
    throw new HardhatFhevmError(
      `Missing required option '--${optionName}'.`,
    );
  }

  return value;
}

export default publicDecryptTaskAction;
