export type Target = {
  id: string;
  name: string;
  pluginDir: string;
  buildCmd: string;
  checkCmd: string;
  testCmd: string;
  typecheckCmd: string;
  v2PluginDir: string;
  hhv3RepoRoot: string;
  mockUtilsDir: string;
  importStyle: string;
  errorPattern: string;
  testPattern: string;
  codeStyle: string;
  reviewChecklist: string[];
  refactorChecklist: string[];
};

export const FHEVM_TARGET: Target = {
  id: "fhevm-hh-v3",
  name: "fhevm Hardhat v3 Plugin",
  pluginDir: "packages/hardhat-plugin-v3",
  buildCmd: "cd packages/hardhat-plugin-v3 && npm run build",
  checkCmd: "cd packages/hardhat-plugin-v3 && npm run check",
  testCmd: "cd packages/hardhat-plugin-v3 && npm run test",
  typecheckCmd: "cd packages/hardhat-plugin-v3 && npm run typecheck",
  v2PluginDir: "packages/hardhat-plugin/src",
  hhv3RepoRoot: "/Users/msaug/zama/hardhat",
  mockUtilsDir: "packages/mock-utils/src",
  importStyle:
    'import { ... } from "hardhat/config"; import type { ... } from "hardhat/types";',
  errorPattern:
    "HardhatError with @nomicfoundation/hardhat-errors, typed error codes",
  testPattern:
    "node --test ./test/**/*.test.ts — Node 24 native test runner with TypeScript",
  codeStyle:
    "ESM with .js extensions, import type for type-only, bracket notation for index sigs, undefined checks on indexed access",
  reviewChecklist: [
    "v3 API correctness — HardhatPlugin object structure, hook handlers, task builders",
    "Hook handlers lazy-loaded via dynamic imports",
    "Tasks using .build() with proper types",
    "network.newConnection / network.onRequest used correctly",
    "ESM imports with .js extensions throughout",
    "import type for type-only imports (verbatimModuleSyntax)",
    "Bracket notation for index signatures (noPropertyAccessFromIndexSignature)",
    "Undefined checks on indexed access (noUncheckedIndexedAccess)",
    "No any casts — proper generics and type narrowing",
    "Error handling using @nomicfoundation/hardhat-errors patterns",
    "Functional parity with v2 plugin (same hre.fhevm API surface)",
    "All RPC methods still intercepted",
    "All public functions have tests",
  ],
  refactorChecklist: [
    "Code duplication — extract shared logic into utils",
    "Naming consistency — PascalCase types, camelCase functions/variables",
    "Public API surface — minimize exports, keep internals private",
    "Import organization — clean up unused imports",
    "Dead code — remove unused functions or types",
    "Consistent error handling patterns",
    "Documentation — JSDoc on all public APIs",
  ],
};

export function getTarget(): Target {
  return FHEVM_TARGET;
}
