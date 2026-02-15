import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { requireTaskOption } from "./task-options.js";

type CheckFhevmCompatibilityTaskArgs = {
  readonly address: string | undefined;
};

const checkFhevmCompatibilityTaskAction: NewTaskActionFunction<
  CheckFhevmCompatibilityTaskArgs
> = async (checkFhevmCompatibilityTaskArgs, hre) => {
  const contractAddress = requireTaskOption(
    checkFhevmCompatibilityTaskArgs["address"],
    "address",
  );

  const networkConnection = await hre["network"].connect();
  let coprocessorConfig: Awaited<
    ReturnType<typeof networkConnection["fhevm"]["getCoprocessorConfig"]>
  >;

  try {
    coprocessorConfig =
      await networkConnection["fhevm"].getCoprocessorConfig(contractAddress);
  } finally {
    await networkConnection.close();
  }

  console.log(JSON.stringify(coprocessorConfig, null, 2));
};

export default checkFhevmCompatibilityTaskAction;
