# Phase 6 Production Context ([pass 1/5] phase-6-production)

## Scope
This document captures implementation context for **Phase 6: Plugin API Fix & Production Readiness** in the Hardhat v2 -> v3 migration of `@fhevm/hardhat-plugin`.

Primary goals from `scripts/smithers-hh-v3/prompts/prd.md` and `scripts/smithers-hh-v3/prompts/PRD_PLUGIN_FIX.md`:
- Make `const { ethers, fhevm } = await network.connect()` work.
- Move from `hre.fhevm` to `connection.fhevm`.
- Auto-deploy mock FHE infrastructure on local/mock connections.
- Delete dead v3 paths (`initializeCLIApi`, `hre.fhevm` plumbing, provider fallback/cache paths where obsolete).
- Move infrastructure logic/constants from `test/e2e/` into `src/internal/`.

## Source Material Read
- `scripts/smithers-hh-v3/prompts/prd.md` (Phase 6 section)
- `scripts/smithers-hh-v3/prompts/PRD_PLUGIN_FIX.md`
- `scripts/smithers-hh-v3/prompts/codebase-context.md`
- `scripts/smithers-hh-v3/prompts/v2-v3-mapping.md`
- `packages/hardhat-plugin/src/index.ts`
- `packages/hardhat-plugin/src/` (recursive listing)
- `packages/mock-utils/src/` (recursive listing + key exports)
- `/Users/msaug/zama/hardhat/v-next/hardhat/` (HH v3 source)
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/` (reference plugin)

## Requested Directory Listings

### v2 plugin source (`ls packages/hardhat-plugin/src`)
- `error.ts`
- `index.ts`
- `internal/`
- `task-names.ts`
- `tasks/`
- `type-extensions.ts`
- `types.ts`

### Hardhat v3 source
Requested in prompt:
- `/Users/msaug/zama/hardhat/v-next/packages/hardhat` (not present locally)

Resolved local path:
- `/Users/msaug/zama/hardhat/v-next/hardhat`

`ls /Users/msaug/zama/hardhat/v-next/hardhat`:
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `console.sol`
- `coverage.sol`
- `eslint.config.js`
- `package.json`
- `src/`
- `templates/`
- `test/`
- `tsconfig.json`

### mock-utils source (`fd . packages/mock-utils/src -d 4`)
Key top-level entries:
- `constants.ts`
- `index.ts`
- `ethers/`
- `fhevm/`
- `relayer-sdk/`
- `utils/`

## v2 Entry Point Baseline
Source: `packages/hardhat-plugin/src/index.ts`

The v2 plugin uses imperative registration:
- `extendConfig(configExtender)`
- `extendEnvironment(envExtender)`
- `extendProvider(providerExtender)`
- side-effect task loading via `./tasks/builtin-tasks` and `./tasks/fhevm`
- side-effect type augmentation via `./type-extensions`

This is the behavioral baseline to preserve in v3 using declarative plugin APIs.

## Hardhat v3 Plugin API References (Authoritative)
Core references:
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/plugins.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/types/tasks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/config.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/core/tasks/builders.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/type-extensions/hooks.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/internal/builtin-plugins/network-manager/hook-handlers/network.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat/src/plugins.ts`

Reference implementation (`@nomicfoundation/hardhat-ethers` v4):
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/index.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/type-extensions.ts`
- `/Users/msaug/zama/hardhat/v-next/hardhat-ethers/src/internal/hook-handlers/network.ts`

Confirmed API patterns:
- Export a declarative `HardhatPlugin` object.
- Use lazy hook handler factories in `hookHandlers`.
- Add connection-level capabilities via `network.newConnection` (same pattern as `connection.ethers`).
- Intercept JSON-RPC via `network.onRequest`.
- Define tasks with builders (`task`, `overrideTask`, `emptyTask`) and `.build()`.
- Use `HardhatError`/`HardhatPluginError` from `@nomicfoundation/hardhat-errors`.

## Current v3 Plugin State (Phase 6 Audit)

### Current plugin files
- `packages/hardhat-plugin-v3/src/index.ts`
- `packages/hardhat-plugin-v3/src/type-extensions.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/hre.ts`
- `packages/hardhat-plugin-v3/src/internal/hook-handlers/network.ts`
- `packages/hardhat-plugin-v3/src/internal/FhevmEnvironment.ts`
- `packages/hardhat-plugin-v3/src/internal/provider-context.ts`
- `packages/hardhat-plugin-v3/src/internal/constants.ts`
- `packages/hardhat-plugin-v3/test/e2e/mock-fhevm-infrastructure.ts`
- `packages/hardhat-plugin-v3/test/e2e/scenario-helpers.ts`

### Findings against target API
- `src/type-extensions.ts` augments `hardhat/types/hre` (currently `hre.fhevm`), not `hardhat/types/network`.
- `src/internal/hook-handlers/hre.ts` sets `hre["fhevm"]`.
- `src/internal/hook-handlers/network.ts` syncs provider cache but does **not** inject `connection["fhevm"]`.
- Auto setup of ACL/FHEVMExecutor/InputVerifier/HCULimit exists only in `test/e2e/mock-fhevm-infrastructure.ts`.
- `HardhatFhevmRuntimeEnvironment` still exposes `initializeCLIApi()` and task actions still call it.
- Provider-context fallback paths still exist (`getLatestProvider` / `withProviderConnection`) and need re-evaluation once connection-owned API is in place.

### `hre.fhevm` usage surface (must migrate)
`rg` audit shows `hardhatRuntimeEnvironment["fhevm"]` usage across E2E tests and task actions, including:
- `test/e2e/aplusb.test.ts`
- `test/e2e/confidential-erc20.fixture.ts`
- `test/e2e/confidential-erc20.test.ts`
- `test/e2e/fhe-counter-public-decrypt.test.ts`
- `test/e2e/fhe-counter-user-decrypt.test.ts`
- `test/e2e/operator-scenarios.ts`
- `test/e2e/rand.test.ts`
- `test/e2e/test-acl.test.ts`
- `test/e2e/test-fhe-not-initialized.test.ts`
- task actions under `src/internal/tasks/actions/*.ts`

## Constants & Infrastructure Mapping (v2 + tests -> v3 src)

### v2 constants reference
Source: `packages/hardhat-plugin/src/internal/constants.ts`

Useful values for Phase 6 porting:
- `PRIVATE_KEY_KMS_SIGNER`
- `PRIVATE_KEY_COPROCESSOR_SIGNER`
- `DECRYPTION_ADDRESS`
- `INPUT_VERIFICATION_ADDRESS`
- `KMS_THRESHOLD`
- `INPUT_VERIFIER_THRESHOLD`
- `DEVELOPMENT_NETWORK_CHAINID`
- local `ACL/Coprocessor/KMSVerifier` addresses under `FHEVM_SOLIDITY_PACKAGE.LocalConfig`

### test-only constants currently outside src
Source: `packages/hardhat-plugin-v3/test/e2e/mock-fhevm-infrastructure.ts`
- `LOCAL_ACL_ADDRESS = 0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D`
- `LOCAL_COPROCESSOR_ADDRESS = 0xe3a9105a3a932253A70F126eb1E3b589C643dD24`
- `LOCAL_CHAIN_ID = 31337`
- `GATEWAY_CHAIN_ID = 10901`
- `INPUT_VERIFICATION_ADDRESS = 0x812b06e1CDCE800494b79fFE4f925A504a9A9810`
- thresholds currently literal in setup call

### Required move
- Consolidate needed constants into `packages/hardhat-plugin-v3/src/internal/constants.ts`.
- Move deployment/initialization logic to a new `src/internal/mock-infrastructure.ts`.
- Delete `test/e2e/mock-fhevm-infrastructure.ts` after migration.

## mock-utils Capabilities Relevant to Phase 6
From `packages/mock-utils/src/index.ts` and related files:
- `MockCoprocessor`, `FhevmDBMap`
- provider helpers: `minimalProviderSend`, `MinimalProvider`, provider detection
- storage helpers: `setInitializableStorage`, `setOwnableStorage`
- relayer RPC method constants and payload helpers (`relayer.*`)
- typed decrypt option types in `fhevm/userDecrypt.ts`

These are sufficient for implementing in-plugin auto-setup and runtime decrypt behavior without test-only helpers.

## Phase 6 Migration Checklist (Implementation Guide)
1. Replace HRE type augmentation with `NetworkConnection` augmentation in `src/type-extensions.ts`.
2. Keep HRE hook initialization, but remove `hre["fhevm"]` assignment.
3. In `network.newConnection`, inject `networkConnection["fhevm"]` from `fhevmContext`.
4. Add `ensureMockInfrastructure(provider)` call in `network.newConnection`.
5. Create `src/internal/mock-infrastructure.ts` using `@fhevm/host-contracts` artifacts + `@fhevm/mock-utils` helpers.
6. Perform exact bytecode verification at expected addresses before deciding setup is complete.
7. Detect mock runtime via `hardhat_metadata`; skip setup on real networks.
8. Remove `initializeCLIApi()` from runtime API/types and task actions.
9. Re-evaluate/remove latest-provider fallback paths once all call-sites have a connection/provider.
10. Update all tests/tasks from `hre["fhevm"]` to `connection["fhevm"]`/`network.connect()` destructuring.

## Summary
Phase 6 context is complete with:
- explicit target behavior from PRD,
- concrete v2 baseline references,
- authoritative Hardhat v3 API references,
- current v3 gap audit (`hre.fhevm`, no `connection.fhevm`, no auto-setup), and
- a direct migration checklist for productionizing the plugin API.
