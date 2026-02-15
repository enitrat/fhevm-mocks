import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { withNetworkConnection } from "./network-connection.js";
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

  const clearValue = await withNetworkConnection(
    hre,
    async (networkConnection) => {
      const fhevm = networkConnection["fhevm"];
      return dispatchDecryptByType<bigint | boolean | string>(
        typeName,
        {
          onEuint: async (fhevmType) =>
            fhevm.userDecryptEuint(
              fhevmType,
              handle,
              contractAddress,
              user,
            ),
          onEbool: async () =>
            fhevm.userDecryptEbool(handle, contractAddress, user),
          onEaddress: async () =>
            fhevm.userDecryptEaddress(handle, contractAddress, user),
        },
      );
    },
  );

  console.log(clearValue);
};

export default userDecryptTaskAction;
