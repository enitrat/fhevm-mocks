# Codebase Context: fhevm-mocks

## Repository Structure

npm workspaces monorepo with two packages:

```
fhevm-mocks/
├── packages/
│   ├── mock-utils/          # @fhevm/mock-utils — Core FHE mock utilities
│   │   └── src/             # MockCoprocessor, FhevmDBMap, crypto helpers
│   ├── hardhat-plugin/      # @fhevm/hardhat-plugin — Hardhat v2 integration
│   │   └── src/
│   │       ├── index.ts                # Plugin entry: extendConfig/Environment/Provider
│   │       ├── type-extensions.ts      # Module augmentation for HRE
│   │       ├── internal/
│   │       │   ├── EnvironmentExtender.ts    # lazyObject → hre.fhevm
│   │       │   ├── FhevmEnvironment.ts       # Core orchestrator (1096 lines)
│   │       │   ├── FhevmExternalAPI.ts       # User-facing hre.fhevm.* methods
│   │       │   ├── FhevmMockProvider.ts      # Network detection & abstraction
│   │       │   ├── FhevmContractsRepository.ts
│   │       │   ├── provider/
│   │       │   │   └── FhevmProviderExtender.ts  # ProviderWrapper subclass
│   │       │   └── deploy/
│   │       │       └── setup.ts              # Contract deployment via hardhat_setCode
│   │       └── tasks/
│   │           ├── builtin-tasks.ts          # Overrides: test, node, compile, clean
│   │           └── fhevm.ts                  # Custom CLI: user-decrypt, public-decrypt, etc.
│   └── hardhat-plugin-v3/   # NEW — target of this migration
└── scripts/
    └── smithers-hh-v3/      # This workflow
```

## Key Plugin Concepts

### Provider Wrapping (v2)
`FhevmProviderExtender extends ProviderWrapper` intercepts EIP-1193 `request()` calls.
Custom RPC methods: `fhevm_relayer_v1_user_decrypt`, `fhevm_relayer_v1_public_decrypt`,
`fhevm_relayer_v1_input_proof`, `fhevm_get_clear_text`, `fhevm_relayer_metadata`.
Also intercepts `eth_estimateGas` (120% multiplier) and `eth_sendTransaction` (error formatting).

### Environment Extension (v2)
`lazyObject(() => fhevmContext.get().externalFhevmAPI)` adds `hre.fhevm` to HRE.
The `FhevmEnvironment` singleton manages: network detection, contract deployment,
mock coprocessor, FhevmInstance (SDK), and the external API surface.

### Task Overrides (v2)
- `TASK_TEST` → deploys FHE contracts before running tests
- `TASK_NODE` → deploys when starting `hardhat node`
- `TASK_CLEAN` → cleans `fhevmTemp/` cache
- `TASK_COMPILE_GET_REMAPPINGS` → adds `@fhevm/solidity/config` remapping
- `TASK_COMPILE_SOLIDITY_GET_SOURCE_PATHS` → injects generated ZamaConfig.sol

### Mock vs Real Mode
On Hardhat/Anvil: uses in-memory MockCoprocessor with FhevmDBMap.
On Sepolia/Mainnet: forwards to external relayer service.

## Dependencies Between Packages

- `hardhat-plugin` depends on `mock-utils` for MockCoprocessor
- `hardhat-plugin` depends on `@fhevm/host-contracts` for contract artifacts
- `hardhat-plugin` depends on `@zama-fhe/relayer-sdk` for testnet/mainnet relayer
- `hardhat-plugin-v3` should share `mock-utils` and `host-contracts`

## Hardhat v3 Source

Local checkout at `/Users/msaug/zama/hardhat` — this is the authoritative
reference for v3 plugin APIs.
