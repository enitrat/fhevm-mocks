import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { HardhatFhevmError } from "../../../error.js";

type ResolveFhevmConfigTaskArgs = {
  readonly acl: string | undefined;
  readonly kms: string | undefined;
};

const resolveFhevmConfigTaskAction: NewTaskActionFunction<ResolveFhevmConfigTaskArgs> = async (
  resolveFhevmConfigTaskArgs,
  hre,
) => {
  const aclAddress = resolveFhevmConfigTaskArgs["acl"];
  const kmsAddress = resolveFhevmConfigTaskArgs["kms"];

  if (aclAddress === undefined) {
    throw new HardhatFhevmError("Missing required option '--acl'.");
  }
  if (kmsAddress === undefined) {
    throw new HardhatFhevmError("Missing required option '--kms'.");
  }

  const relayerMetadata = await hre.fhevm.getRelayerMetadata();
  console.log(
    JSON.stringify(
      {
        acl: aclAddress,
        kms: kmsAddress,
        relayerMetadata,
      },
      null,
      2,
    ),
  );
};

export default resolveFhevmConfigTaskAction;
