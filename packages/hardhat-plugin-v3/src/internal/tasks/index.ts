import type {
  TaskDefinition,
} from "hardhat/types/tasks";

import { emptyTask, task } from "hardhat/config";
import { ArgumentType } from "hardhat/types/arguments";

import {
  SCOPE_FHEVM,
  SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY,
  SCOPE_FHEVM_TASK_INSTALL_SOLIDITY,
  SCOPE_FHEVM_TASK_PUBLIC_DECRYPT,
  SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG,
  SCOPE_FHEVM_TASK_SETUP,
  SCOPE_FHEVM_TASK_USER_DECRYPT,
} from "../../task-names.js";

function createRequiredStringOption<NameT extends string>(
  name: NameT,
  description: string,
): {
  readonly name: NameT;
  readonly description: string;
  readonly type: ArgumentType.STRING_WITHOUT_DEFAULT;
  readonly defaultValue: undefined;
} {
  return {
    name,
    description,
    type: ArgumentType.STRING_WITHOUT_DEFAULT,
    defaultValue: undefined,
  };
}

export const fhevmTasks: TaskDefinition[] = [
  emptyTask(SCOPE_FHEVM, "Fhevm related commands").build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_SETUP],
    "Backward-compatible no-op retained for v2 CLI workflows",
  )
    .setAction(() => import("./actions/setup.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_INSTALL_SOLIDITY],
    "Install required fhevm solidity files for the selected network",
  )
    .addFlag({
      name: "ignoreCache",
      description: "Force recomputing generated solidity artifacts",
    })
    .setAction(() => import("./actions/install-solidity.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_USER_DECRYPT],
    "Perform a user-scoped decryption of a bytes32 handle",
  )
    .addOption(
      createRequiredStringOption(
        "type",
        "FHE type name (e.g. ebool, euint8, euint16)",
      ),
    )
    .addOption(
      createRequiredStringOption(
        "handle",
        "Encrypted handle bytes32",
      ),
    )
    .addOption(
      createRequiredStringOption("user", "Signer index used for decryption"),
    )
    .addOption(
      createRequiredStringOption(
        "contract",
        "Contract address that owns the encrypted handle",
      ),
    )
    .setAction(() => import("./actions/user-decrypt.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_PUBLIC_DECRYPT],
    "Perform a public decryption of a bytes32 handle",
  )
    .addOption(
      createRequiredStringOption(
        "type",
        "FHE type name (e.g. ebool, euint8, euint16)",
      ),
    )
    .addOption(
      createRequiredStringOption(
        "handle",
        "Encrypted handle bytes32",
      ),
    )
    .setAction(() => import("./actions/public-decrypt.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY],
    "Check whether a contract has a valid fhevm coprocessor configuration",
  )
    .addOption(
      createRequiredStringOption("address", "Contract address to inspect"),
    )
    .setAction(() => import("./actions/check-fhevm-compatibility.js"))
    .build(),
  task(
    [SCOPE_FHEVM, SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG],
    "Resolve fhevm config details from ACL and KMS addresses",
  )
    .addOption(createRequiredStringOption("acl", "ACL contract address"))
    .addOption(
      createRequiredStringOption("kms", "KMS verifier contract address"),
    )
    .setAction(() => import("./actions/resolve-fhevm-config.js"))
    .build(),
];
