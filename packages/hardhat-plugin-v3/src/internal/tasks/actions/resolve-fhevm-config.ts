import type { NewTaskActionFunction } from "hardhat/types/tasks";

import { withNetworkConnection } from "./network-connection.js";
import { requireTaskOption } from "./task-options.js";

type ResolveFhevmConfigTaskArgs = {
  readonly acl: string | undefined;
  readonly kms: string | undefined;
};

const resolveFhevmConfigTaskAction: NewTaskActionFunction<ResolveFhevmConfigTaskArgs> = async (
  resolveFhevmConfigTaskArgs,
  hre,
) => {
  const aclAddress = requireTaskOption(resolveFhevmConfigTaskArgs["acl"], "acl");
  const kmsAddress = requireTaskOption(resolveFhevmConfigTaskArgs["kms"], "kms");

  const relayerMetadata = await withNetworkConnection(
    hre,
    async (networkConnection) => networkConnection["fhevm"].getRelayerMetadata(),
  );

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
