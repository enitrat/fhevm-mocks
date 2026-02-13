# Hardhat v2 → v3 API Mapping

## Plugin Definition

| v2 | v3 |
|----|-----|
| Imperative calls in `index.ts` | Declarative `HardhatPlugin` object, exported as default |
| `extendConfig(fn)` | `hookHandlers.config` → `extendUserConfig` / `resolveUserConfig` hooks |
| `extendEnvironment(fn)` | `hookHandlers.hre` → `created` hook |
| `extendProvider(fn)` | `hookHandlers.network` → `newConnection` / `onRequest` hooks |

### v3 Plugin Structure

```typescript
const myPlugin: HardhatPlugin = {
  id: "my-plugin-id",
  npmPackage: "@org/my-plugin",
  dependencies?: () => [import("other-plugin")],
  hookHandlers: {
    config: () => import("./hook-handlers/config.js"),
    hre: () => import("./hook-handlers/hre.js"),
    network: () => import("./hook-handlers/network.js"),
  },
  tasks: [/* task definitions */],
};
export default myPlugin;
```

## Config Extension

| v2 | v3 |
|----|-----|
| `ConfigExtender` callback | `ConfigHooks.extendUserConfig(config, next)` |
| Direct mutation of config | Chain of responsibility with `next()` |
| N/A | `ConfigHooks.validateUserConfig(config)` returns errors |
| N/A | `ConfigHooks.resolveUserConfig(userConfig, resolve, next)` |

## Environment Extension

| v2 | v3 |
|----|-----|
| `lazyObject(() => value)` | Direct initialization in `hre.created` hook |
| `HardhatRuntimeEnvironment` from `hardhat/types/runtime` | From `hardhat/types/hre` |
| `EnvironmentExtender` callback | `HardhatRuntimeEnvironmentHooks.created(context, hre)` |

## Provider / Network

| v2 | v3 |
|----|-----|
| `extendProvider(fn)` | `NetworkHooks.newConnection(context, next)` |
| `class X extends ProviderWrapper` | No ProviderWrapper — use `onRequest` hook |
| `provider.request({method, params})` | `NetworkHooks.onRequest(context, conn, req, next)` |
| `hre.network.provider` | `(await hre.network.connect()).provider` |
| `hre.network.name` | `connection.networkName` |

### RPC Interception Pattern (v3)

```typescript
async onRequest(context, connection, jsonRpcRequest, next) {
  if (jsonRpcRequest.method === "fhevm_custom_method") {
    return { jsonrpc: "2.0", id: jsonRpcRequest.id, result: handleCustom(jsonRpcRequest.params) };
  }
  return next(context, connection, jsonRpcRequest);
}
```

## Tasks

| v2 | v3 |
|----|-----|
| `task("name", "desc").setAction(fn)` | `task("name", "desc").setAction(() => import("./action.js")).build()` |
| `scope("name", "desc")` | `emptyTask(["name"], "desc").build()` |
| Override: `task("existing").setAction(fn)` | `overrideTask("existing").setAction(() => import("./override.js")).build()` |
| `runSuper(taskArgs)` | Same — available in `TaskOverrideActionFunction` |
| Tasks as side effects | Tasks in plugin's `tasks: []` array |
| Task actions inline | Task actions lazy-loaded via `() => import()` |

## Errors

| v2 | v3 |
|----|-----|
| `import { HardhatPluginError } from "hardhat/plugins"` | `import { HardhatPluginError } from "@nomicfoundation/hardhat-errors"` |
| `new HardhatPluginError("plugin-name", msg)` | `new HardhatPluginError("plugin-id", msg)` |

## Utilities

| v2 | v3 |
|----|-----|
| `lazyObject(fn)` from `hardhat/plugins` | Removed — use getters or init in hooks |
| `lazyFunction(fn)` from `hardhat/plugins` | Removed |

## Type Extensions

| v2 | v3 |
|----|-----|
| `declare module "hardhat/types/runtime"` | `declare module "hardhat/types/hre"` |
| `declare module "hardhat/types/config"` | Same |
| N/A | `declare module "hardhat/types/network"` for `NetworkConnection` |
