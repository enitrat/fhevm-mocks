import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { withNetworkConnection } from "./network-connection.js";
import { dispatchDecryptByType, requireTaskOption } from "./task-options.js";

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

  const clearValue = await withNetworkConnection(
    hre,
    async (networkConnection) => {
      const fhevm = networkConnection["fhevm"];
      return dispatchDecryptByType<bigint | boolean | string>(
        typeName,
        {
          onEuint: async (fhevmType) =>
            fhevm.publicDecryptEuint(fhevmType, handle),
          onEbool: async () => fhevm.publicDecryptEbool(handle),
          onEaddress: async () => fhevm.publicDecryptEaddress(handle),
        },
      );
    },
  );

  console.log(clearValue);
};

export default publicDecryptTaskAction;
