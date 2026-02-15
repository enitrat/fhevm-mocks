/**
 * Root scope for all fhevm CLI subcommands.
 */
export const SCOPE_FHEVM = "fhevm";
/**
 * Backward-compatible setup task retained for v2 CLI workflows.
 */
export const SCOPE_FHEVM_TASK_SETUP = "setup";
/**
 * Installs fhevm Solidity artifacts required by the selected network.
 */
export const SCOPE_FHEVM_TASK_INSTALL_SOLIDITY = "install-solidity";
/**
 * Decrypts an encrypted handle using user-scoped relayer credentials.
 */
export const SCOPE_FHEVM_TASK_USER_DECRYPT = "user-decrypt";
/**
 * Decrypts an encrypted handle without user-scoped relayer credentials.
 */
export const SCOPE_FHEVM_TASK_PUBLIC_DECRYPT = "public-decrypt";
/**
 * Validates that a contract is configured against a compatible coprocessor.
 */
export const SCOPE_FHEVM_TASK_CHECK_FHEVM_COMPATIBILITY = "check-fhevm-compatibility";
/**
 * Resolves ACL/KMS addresses with relayer metadata into a full fhevm config.
 */
export const SCOPE_FHEVM_TASK_RESOLVE_FHEVM_CONFIG = "resolve-fhevm-config";
