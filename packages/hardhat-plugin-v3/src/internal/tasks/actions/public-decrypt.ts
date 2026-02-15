import type { NewTaskActionFunction } from "hardhat/types/tasks";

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

  const networkConnection = await hre["network"].connect();

  try {
    const fhevm = networkConnection["fhevm"];
    const clearValue = await dispatchDecryptByType<bigint | boolean | string>(
      typeName,
      {
        onEuint: async (fhevmType) => fhevm.publicDecryptEuint(fhevmType, handle),
        onEbool: async () => fhevm.publicDecryptEbool(handle),
        onEaddress: async () => fhevm.publicDecryptEaddress(handle),
      },
    );

    console.log(clearValue);
  } finally {
    await networkConnection.close();
  }
};

export default publicDecryptTaskAction;
