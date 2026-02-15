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

  const clearValue = await dispatchDecryptByType<bigint | boolean | string>(
    typeName,
    {
      onEuint: async (fhevmType) => hre.fhevm.publicDecryptEuint(fhevmType, handle),
      onEbool: async () => hre.fhevm.publicDecryptEbool(handle),
      onEaddress: async () => hre.fhevm.publicDecryptEaddress(handle),
    },
  );

  console.log(clearValue);
};

export default publicDecryptTaskAction;
