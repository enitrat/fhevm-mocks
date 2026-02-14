# Phase 4 Context: E2E Testing ([pass 1/5] phase-4-e2e)

## Scope and Inputs
This pass gathers implementation context only for Phase 4 E2E/documentation work.

Read sources:
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`
- `packages/mock-utils/src/fhevm/relayer/methods.ts`
- Hardhat v3 references under `/Users/msaug/zama/hardhat/v-next/hardhat/src/**`

## Phase 4 PRD Goals and Deliverables
Source: `scripts/smithers-hh-v3/prompts/prd.md` (Phase 4 section).

Goals:
- Ship a production README for `@fhevm/hardhat-plugin-v3`.
- Port critical v2 E2E scenarios to Hardhat v3 runtime.
- Validate full encrypt -> on-chain compute -> decrypt flow end-to-end.

Required deliverables (8):
- README for v3 package.
- E2E infra under `packages/hardhat-plugin-v3/test/e2e/`.
- 5 core-flow scenarios (APlusB, public decrypt, user decrypt, ACL, not-initialized).
- Operator subset coverage.
- Randomness coverage.
- One app-level smoke test.
- `typecheck` and `test` pass (unit + E2E).
- Minimal/intended dependencies.

Status snapshot from repository + prior feedback:
- Completed: E2E infra baseline, checks passing, minimal dependency set.
- Partially completed: core flow (2/5 scenarios present).
- Missing: README, 3 remaining core scenarios, all operator tests, randomness tests, app-level smoke test.

## Requested Listings
### v2 plugin root listing (`ls packages/hardhat-plugin/src`)
- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

### Hardhat v3 listing
Requested path in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present in local checkout)

Resolved local v3 package path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Listing (`ls /Users/msaug/zama/hardhat/v-next/hardhat`):
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `console.sol`
- `coverage.sol`
- `eslint.config.js`
- `package.json`
- `src`
- `templates`
- `test`
- `tsconfig.json`

## v2 Plugin Entry and Behavior to Preserve
### Entry point (`packages/hardhat-plugin/src/index.ts`)
- Imports `@nomicfoundation/hardhat-ethers` side-effect.
- Registers imperatively:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks via side effects:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads runtime type augmentation: `./type-extensions`.

### Key v2 implementation files for migration/e2e behavior
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

Critical behavior represented there:
- `hre.fhevm` lazy injection.
- Provider RPC interception for relayer methods and `fhevm_getClearText`.
- `eth_estimateGas` 120% bump, send-transaction error mutation, `evm_revert` follow-up handling.
- Test/node/bootstrap task behavior and compile remapping/source injection.

## Hardhat v3 API References (authoritative files read)
Core plugin API:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

Network hook typing/usage:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/index.ts`

Task declaration examples:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/solidity/index.ts`

Key v3 facts:
- Plugin is declarative `HardhatPlugin` object.
- Hook handlers are lazy factories by category.
- Network interception is via `network` hooks (`newConnection`, `onRequest`, `closeConnection`).
- Tasks are declarative definitions and must be `.build()` outputs.
- Plugin errors are from `@nomicfoundation/hardhat-errors`.

## v2 -> v3 Mapping (Phase 4 relevant)
| v2 | v3 |
| --- | --- |
| `extendConfig` | `hookHandlers.config` |
| `extendEnvironment` | `hookHandlers.hre.created` |
| `extendProvider` + `ProviderWrapper` | `hookHandlers.network.onRequest` (+ `newConnection`/`closeConnection`) |
| side-effect `task/subtask/scope` | declarative `task/overrideTask/emptyTask` + `.build()` in plugin `tasks` |
| `HardhatPluginError` from `hardhat/plugins` | `HardhatError` / `HardhatPluginError` from `@nomicfoundation/hardhat-errors` |

## Mock Utils Context for E2E
Relevant entry surface:
- `packages/mock-utils/src/index.ts`

Useful capabilities for E2E porting:
- Relayer RPC constants:
  - `fhevm_relayer_metadata`
  - `fhevm_relayer_v1_public_decrypt`
  - `fhevm_relayer_v1_user_decrypt`
  - `fhevm_relayer_v1_input_proof`
  - `fhevm_getClearText`
  - `fhevm_createDecryptionSignatures`
  from `packages/mock-utils/src/fhevm/relayer/methods.ts`
- Mock provider/network detection: `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- Mock decrypt/input-proof behavior and EIP-712 helpers: `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- Event-driven coprocessor processing + handle DB: `packages/mock-utils/src/fhevm/coprocessor/MockCoprocessor.ts`

## Current v3 Package Baseline (E2E-focused)
Source package:
- `packages/hardhat-plugin-v3`

Plugin wiring present:
- `packages/hardhat-plugin-v3/src/index.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/config.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/tasks/index.ts`

E2E files currently present:
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/aplusb.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fhe-counter-public-decrypt.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/APlusB.sol`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/contracts/FHECounterPublicDecrypt.sol`

Observed gap summary against Phase 4:
- README file absent at `packages/hardhat-plugin-v3/README.md`.
- Core-flow coverage at 2/5 (missing user-decrypt, ACL, not-initialized).
- Operator/randomness/app smoke suites absent.

## Source Targets for Remaining E2E Ports
Primary v2 E2E sources:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/*.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`

Likely contract fixtures to reuse:
- `packages/hardhat-plugin/contracts/test/internal/*.sol`
- `packages/hardhat-plugin/contracts/test/doc-examples/AplusB.sol`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## Execution Note
`packages/hardhat-plugin-v3/package.json` already exposes the required validation command:
- `npm run check` -> `npm run typecheck && npm run test`
