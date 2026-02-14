# Phase 3 Context: Tests & Validation ([pass 1/5])

## PRD Goals (from `scripts/smithers-hh-v3/prompts/prd.md`)
Phase 3 targets are:
- Migrate test infrastructure to the Hardhat v3 plugin.
- Ensure existing v2 scenarios still pass against the v3 package.
- Add v3-specific coverage for hook lifecycle and connection management.

PRD deliverables for this phase:
- All tests pass.
- Build + typecheck clean.
- Functional parity with v2 plugin behavior.

## References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## v2 Plugin Inventory (`packages/hardhat-plugin/src`)
Top-level listing (`ls`):
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal/`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks/`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Recursive key files (`fd . packages/hardhat-plugin/src`):
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### v2 Entry Point Summary (`packages/hardhat-plugin/src/index.ts`)
The v2 plugin entrypoint:
- Imports `@nomicfoundation/hardhat-ethers` for ethers integration.
- Registers imperative extension points:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks via side-effect imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads runtime type extension through `./type-extensions`.

Phase-3 test-critical v2 behavior to preserve:
- Task overrides in `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`:
  - `test`, `clean`, compile subtasks, node startup subtasks.
- HRE extension in `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`:
  - `lazyObject` + `fhevmContext` wiring for `hre.fhevm`.
- RPC interception in `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`:
  - `eth_estimateGas`, `eth_sendTransaction`, `evm_revert`
  - `fhevm_relayer_metadata`
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_public_decrypt`
  - `fhevm_relayer_v1_input_proof`
  - `fhevm_getClearText`

## Hardhat v3 Reference Inventory
Requested path in the task was:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present in this checkout)

Resolved source path used:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Top-level listing (`ls`):
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/`
- `/Users/msaug/zama/hardhat/v-next/hardhat/package.json`
- `/Users/msaug/zama/hardhat/v-next/hardhat/README.md`

Key v3 plugin API files read:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/hre.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/test/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/node/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`

### Hardhat v3 API Notes Relevant to Phase-3 Tests
- Plugin model is declarative `HardhatPlugin` object (`types/plugins.ts`).
- Hook handlers are lazy category factories (`hookHandlers: { ... }`).
- Config hooks are chain-based:
  - `extendUserConfig`, `validateUserConfig`, `resolveUserConfig` (`types/hooks.ts`).
- HRE init uses `hre.created` hook (`types/hooks.ts`).
- Network interception happens through network hooks (module augmentation):
  - `newConnection`, `onRequest`, `closeConnection` (`network-manager/type-extensions/hooks.ts`).
- Tasks are declarative and finalized with `.build()`:
  - `task`, `emptyTask`, `overrideTask` from `internal/core/config.ts`.
- Plugin error import path in v3 is via hardhat plugin re-export:
  - `HardhatPluginError` from `@nomicfoundation/hardhat-errors` (`src/plugins.ts`).

## Mock Utils Inventory (`packages/mock-utils/src`)
Top-level listing (`ls`):
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/`
- `packages/mock-utils/src/fhevm/`
- `packages/mock-utils/src/relayer-sdk/`
- `packages/mock-utils/src/utils/`
- `packages/mock-utils/src/constants.ts`

Key files read for test planning:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/CoprocessorConfig.ts`

Mock-utils capabilities directly useful for v3 tests:
- Canonical relayer RPC method constants for interception assertions.
- Mock coprocessor + DB-backed cleartext resolution path.
- Provider/network detection behaviors for hardhat/anvil/mainnet style branching.
- Coprocessor config readers for compatibility and deployment assertions.

## v2 -> v3 Test Mapping (Phase-3 Focus)

| Behavior under test | v2 source | v3 target surface | Validation focus |
|---|---|---|---|
| Plugin registration | `packages/hardhat-plugin/src/index.ts` | `packages/hardhat-plugin-v3/src/index.ts` | plugin id/dependencies/hookHandlers/tasks wiring |
| HRE extension (`hre.fhevm`) | `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts` | v3 `hre.created` hook handler | `hre.fhevm` availability, initialization timing |
| RPC interception | `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts` | v3 `network.onRequest` hook | relayer/custom RPC parity + passthrough behavior |
| Connection lifecycle | v2 single provider wrapper | v3 `newConnection` + `closeConnection` | per-connection isolation and cleanup |
| Builtin task behavior | `packages/hardhat-plugin/src/tasks/builtin-tasks.ts` | v3 declarative `overrideTask(...).build()` | test/node/compile behavior parity |
| Custom `fhevm` command set | `packages/hardhat-plugin/src/tasks/fhevm.ts` | v3 declarative task definitions | command availability + action outputs/errors |
| Runtime typing | `packages/hardhat-plugin/src/type-extensions.ts` | `hardhat/types/hre` + hook/network extensions | compile-time extension correctness |

## Immediate Validation Commands for Implementation Iterations
- `cd packages/hardhat-plugin-v3 && npm run check`
- `cd packages/hardhat-plugin-v3 && node --test ./test/**/*.test.ts`

## Phase-3 Execution Notes
- Prioritize tests around `network.onRequest` and connection lifecycle first, as these replace v2 provider wrapping.
- Reuse relayer method constants from `@fhevm/mock-utils` in assertions to avoid literal drift.
- Keep Node 24 native test style (`node:test`) and strict TypeScript/ESM conventions.
