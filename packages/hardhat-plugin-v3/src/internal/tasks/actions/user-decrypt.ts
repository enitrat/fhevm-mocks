import {
  isFhevmEaddress,
  isFhevmEbool,
  isFhevmEuint,
  tryParseFhevmType,
} from "@fhevm/mock-utils";
import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { HardhatFhevmError } from "../../../error.js";

type UserDecryptTaskArgs = {
  readonly type: string | undefined;
  readonly handle: string | undefined;
  readonly user: string | undefined;
  readonly contract: string | undefined;
};

const userDecryptTaskAction: NewTaskActionFunction<UserDecryptTaskArgs> = async (
  userDecryptTaskArgs,
  hre,
) => {
  const typeName = requireDefinedOption(userDecryptTaskArgs["type"], "type");
  const handle = requireDefinedOption(userDecryptTaskArgs["handle"], "handle");
  const user = requireDefinedOption(userDecryptTaskArgs["user"], "user");
  const contractAddress = requireDefinedOption(
    userDecryptTaskArgs["contract"],
    "contract",
  );

  const fhevmType = tryParseFhevmType(typeName);
  if (fhevmType === undefined) {
    throw new HardhatFhevmError(`Unknown FHE type '${typeName}'.`);
  }

  const userIdentity: unknown = user;

  if (isFhevmEuint(fhevmType)) {
    const clearValue = await hre.fhevm.userDecryptEuint(
      fhevmType,
      handle,
      contractAddress,
      userIdentity,
    );
    console.log(clearValue);
    return;
  }

  if (isFhevmEbool(fhevmType)) {
    const clearValue = await hre.fhevm.userDecryptEbool(
      handle,
      contractAddress,
      userIdentity,
    );
    console.log(clearValue);
    return;
  }

  if (isFhevmEaddress(fhevmType)) {
    const clearValue = await hre.fhevm.userDecryptEaddress(
      handle,
      contractAddress,
      userIdentity,
    );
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

export default userDecryptTaskAction;
