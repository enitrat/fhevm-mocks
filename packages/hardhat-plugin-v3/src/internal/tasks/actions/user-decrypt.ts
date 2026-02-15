import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { dispatchDecryptByType, requireTaskOption } from "./task-options.js";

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

  const userIdentity: unknown = user;
  const clearValue = await dispatchDecryptByType<bigint | boolean | string>(
    typeName,
    {
      onEuint: async (fhevmType) =>
        hre.fhevm.userDecryptEuint(
          fhevmType,
          handle,
          contractAddress,
          userIdentity,
        ),
      onEbool: async () =>
        hre.fhevm.userDecryptEbool(handle, contractAddress, userIdentity),
      onEaddress: async () =>
        hre.fhevm.userDecryptEaddress(handle, contractAddress, userIdentity),
    },
  );

  console.log(clearValue);
};

export default userDecryptTaskAction;
