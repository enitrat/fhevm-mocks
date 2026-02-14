import {
  isFhevmEaddress,
  isFhevmEbool,
  isFhevmEuint,
  tryParseFhevmType,
} from "@fhevm/mock-utils";
import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { HardhatFhevmError } from "../../../error.js";
import { requireTaskOption } from "./task-options.js";

type PublicDecryptTaskArgs = {
  readonly type: string | undefined;
  readonly handle: string | undefined;
};

const publicDecryptTaskAction: NewTaskActionFunction<PublicDecryptTaskArgs> = async (
  publicDecryptTaskArgs,
  hre,
) => {
  const typeName = requireTaskOption(publicDecryptTaskArgs["type"], "type");
  const handle = requireTaskOption(publicDecryptTaskArgs["handle"], "handle");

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

export default publicDecryptTaskAction;
