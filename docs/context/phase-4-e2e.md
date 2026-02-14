# Phase 4 Context: E2E Testing ([pass 1/5])

## 1) PRD Goals and Checklist
Source: `scripts/smithers-hh-v3/prompts/prd.md` (Phase 4 section).

### Phase 4 goals
- Add production-quality README for `@fhevm/hardhat-plugin-v3`.
- Port critical v2 E2E scenarios to Hardhat v3.
- Validate full encrypt -> compute -> decrypt behavior on a real Hardhat v3 runtime.

### Phase 4 deliverables (8)
- [ ] `packages/hardhat-plugin-v3/README.md` with install/config/tutorial.
- [ ] E2E infrastructure under `packages/hardhat-plugin-v3/test/e2e/`.
- [ ] Core flow tests passing: AplusB, public decrypt, user decrypt, ACL, init check.
- [ ] FHE operator subset tests passing.
- [ ] Randomness tests passing.
- [ ] One application-level smoke test passing.
- [ ] `npm run typecheck` and `npm run test` pass (unit + E2E).
- [ ] Dependencies remain minimal and intentional.

## 2) Prompt References Read
- `scripts/smithers-hh-v3/prompts/prd.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`

## 3) v2 Plugin Inventory
Requested listing command run: `ls -1 packages/hardhat-plugin/src`

- `packages/hardhat-plugin/src/error.ts`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/internal`
- `packages/hardhat-plugin/src/task-names.ts`
- `packages/hardhat-plugin/src/tasks`
- `packages/hardhat-plugin/src/type-extensions.ts`
- `packages/hardhat-plugin/src/types.ts`

Recursive v2 source list (for migration surface):
- `packages/hardhat-plugin/src/internal/ConfigExtender.ts`
- `packages/hardhat-plugin/src/internal/EnvironmentExtender.ts`
- `packages/hardhat-plugin/src/internal/ProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin/src/internal/FhevmExternalAPI.ts`
- `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`
- `packages/hardhat-plugin/src/internal/deploy/setup.ts`
- `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`
- `packages/hardhat-plugin/src/tasks/fhevm.ts`

### v2 entrypoint behavior (`packages/hardhat-plugin/src/index.ts`)
- Imports `@nomicfoundation/hardhat-ethers` as side effect.
- Registers plugin imperatively via:
  - `extendConfig(configExtender)`
  - `extendEnvironment(envExtender)`
  - `extendProvider(providerExtender)`
- Registers tasks through side-effect imports:
  - `./tasks/builtin-tasks`
  - `./tasks/fhevm`
- Loads HRE augmentation via `./type-extensions`.

### v2 runtime/task behaviors to preserve
- Builtin task overrides in `packages/hardhat-plugin/src/tasks/builtin-tasks.ts`:
  - deploy/setup before `test` and `node` flows
  - clean `fhevmTemp` cache on `clean`
  - add remappings/source path injection during compile subtasks
- Provider interception in `packages/hardhat-plugin/src/internal/provider/FhevmProviderExtender.ts`:
  - custom relayer RPC methods
  - `eth_estimateGas` +120%
  - `eth_sendTransaction` error mutation
  - `evm_revert` handling

## 4) Hardhat v3 API Reference Inventory
Requested path from prompt did not exist:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (missing)

Resolved local authoritative path used:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

Requested listing equivalent command run:
- `ls -1 /Users/msaug/zama/hardhat/v-next/hardhat`

Result:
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

Key v3 plugin API files read:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`

Reference v3 plugin examples read:
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-network-helpers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-verify/src/index.ts`

### v3 API facts used for migration
- Plugin is declarative `HardhatPlugin` with `id`, optional `dependencies`, `hookHandlers`, and `tasks`.
- Hook handlers are lazy factories returning `Promise<{ default: HookHandlerCategoryFactory }>`.
- Task definitions are declarative and must call `.build()`.
- Network interception lives in `network` hooks (`newConnection`, `onRequest`, `closeConnection`) via `hardhat/types/hooks` module augmentation.
- Core builder/errors are from `hardhat/config` and `@nomicfoundation/hardhat-errors`.

## 5) v2 -> v3 Mapping (E2E-Relevant)

| v2 surface | v3 equivalent |
|---|---|
| `extendConfig` | `hookHandlers.config` (`extendUserConfig`, `validateUserConfig`, `resolveUserConfig`) |
| `extendEnvironment` + `lazyObject` | `hookHandlers.hre.created` |
| `extendProvider` + `ProviderWrapper.request` | `hookHandlers.network.onRequest` |
| task/override side effects | declarative task definitions in plugin `tasks` array |
| `task(...).setAction(...)` | `task(...).setAction(() => import("...")).build()` |

## 6) v2 E2E Source Inputs to Port
E2E suite root:
- `packages/hardhat-plugin/test/hardhat-mock-engine/`

Priority core-flow suite files (from PRD):
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/AplusB.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterPublicDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/FHECounterUserDecrypt.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestACL.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/TestFHENotInitialized.test.ts`

Randomness source:
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/internal/Rand.fixture.ts`

Operator suites (subset source pool):
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations1.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations2.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations3.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations4.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations5.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations6.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations7.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations8.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations9.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations10.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations11.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations12.ts`
- `packages/hardhat-plugin/test/hardhat-mock-engine/operators/fhevmOperations13.ts`

Application smoke source:
- `packages/hardhat-plugin/test/hardhat-mock-engine/confidentialERC20/ConfidentialERC20.test.ts`

Contract fixtures likely reused by E2E harness:
- `packages/hardhat-plugin/contracts/test/doc-examples/AplusB.sol`
- `packages/hardhat-plugin/contracts/test/internal/FHECounterPublicDecrypt.sol`
- `packages/hardhat-plugin/contracts/test/internal/FHECounterUserDecrypt.sol`
- `packages/hardhat-plugin/contracts/test/internal/TestACL.sol`
- `packages/hardhat-plugin/contracts/test/internal/TestFHENotInitialized.sol`
- `packages/hardhat-plugin/contracts/test/internal/Rand.sol`
- `packages/hardhat-plugin/contracts/test/token/ERC20/TestConfidentialERC20Mintable.sol`

## 7) Mock Utils Inventory (`packages/mock-utils/src`)
Top-level listing command run: `ls -1 packages/mock-utils/src`

- `LICENSE`
- `README.md`
- `_cjs`
- `_esm`
- `_types`
- `_version.ts`
- `constants.test.ts`
- `constants.ts`
- `ethers`
- `fhevm`
- `index.ts`
- `package.json`
- `relayer-sdk`
- `utils`

Key files read for plugin/E2E integration:
- `packages/mock-utils/src/index.ts`
- `packages/mock-utils/src/ethers/FhevmMockProvider.ts`
- `packages/mock-utils/src/fhevm/MockFhevmInstance.ts`
- `packages/mock-utils/src/fhevm/relayer/MockRelayer.ts`

Migration-relevant capabilities exported by mock-utils:
- relayer RPC method constants + payload assertions (`fhevm/relayer/*`)
- mock provider and network detection helpers (`ethers/FhevmMockProvider.ts`, `ethers/hardhat.ts`, `ethers/anvil.ts`)
- EIP-712/user/public decrypt flow helpers (`MockFhevmInstance`, relayer-sdk bridge)
- handle coder and coprocessor event parsing (`FhevmHandleCoder`, `parseCoprocessorEventsFromLogs`)
- mock coprocessor and DB primitives (`MockCoprocessor`, `FhevmDBMap`)

## 8) Current v3 Package Baseline (Observed)
Relevant files read:
- `packages/hardhat-plugin-v3/src/index.ts`
- `packages/hardhat-plugin-v3/src/internal/tasks/index.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/config.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`

Current E2E skeleton files present:
- `packages/hardhat-plugin-v3/test/e2e/fixture-config-path.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-config-path.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.ts`
- `packages/hardhat-plugin-v3/test/e2e/hre-bootstrap.test.ts`
- `packages/hardhat-plugin-v3/test/e2e/fixture-project/hardhat.config.ts`

Observed status relative to PRD Phase 4:
- E2E harness bootstrap exists.
- Core encrypt->compute->decrypt scenarios are not yet ported.
- README for `packages/hardhat-plugin-v3` is still absent.

## 9) Immediate Implementation Guidance for Remaining Phase 4 Work
1. Keep existing `test/e2e` bootstrap and add scenario suites incrementally (start with AplusB).
2. Reuse v2 fixtures/contracts from `packages/hardhat-plugin/contracts/test/` and `packages/hardhat-plugin/test/hardhat-mock-engine/internal/`.
3. Validate each new scenario through the v3 hook path (`hre.created` + `network.onRequest`) not direct internals.
4. Preserve style constraints: ESM `.js` imports, no unchecked index access, no `any` escapes.
5. Run `cd packages/hardhat-plugin-v3 && npm run check` after each change unit.

