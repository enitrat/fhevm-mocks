import {
  isFhevmEaddress,
  isFhevmEbool,
  isFhevmEuint,
  tryParseFhevmType,
} from "@fhevm/mock-utils";
import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { HardhatFhevmError } from "../../../error.js";
import { requireTaskOption } from "./task-options.js";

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
  const typeName = requireTaskOption(userDecryptTaskArgs["type"], "type");
  const handle = requireTaskOption(userDecryptTaskArgs["handle"], "handle");
  const user = requireTaskOption(userDecryptTaskArgs["user"], "user");
  const contractAddress = requireTaskOption(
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

export default userDecryptTaskAction;
