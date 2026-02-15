# Deploying Contracts and Running Tests

During development, you'll cycle through three environments — each one trading
speed for realism. Understanding when to use which saves you from waiting 30
seconds for a testnet confirmation when you could have caught the bug locally
in milliseconds.

## The Three Modes

### Hardhat (In-Process)

This is the default, and where you'll spend 90% of your time. Hardhat spins up
an in-memory blockchain, the plugin installs a mock coprocessor, and everything
runs in the same process as your tests. There's no network, no mining delay, no
external dependencies.

```bash
npx hardhat compile
node --test "./test/**/*.test.ts"
```

The mock coprocessor performs real arithmetic on the underlying values — if your
contract computes `FHE.add(80, 123)`, the mock returns 203. It doesn't do actual
homomorphic encryption (that would be slow), but it faithfully simulates the
*behavior*: ACL enforcement, handle tracking, event emission, everything.

**When to use it:** Unit tests, integration tests, CI pipelines, code coverage,
rapid iteration. Basically always, unless you have a specific reason to use
something else.

**What it can't do:** The state disappears when your process exits. You can't
point a frontend at it, and you can't test against real FHE computation.

### Hardhat Node (Local Network)

Sometimes you need a persistent local blockchain — maybe you're developing a
frontend, or you want to deploy a contract and poke at it manually with CLI
tasks.

Start a long-running local network in one terminal:

```bash
npx hardhat node
```

This gives you a JSON-RPC endpoint at `http://127.0.0.1:8545` with funded test
accounts. The mock coprocessor runs inside this network, so FHE operations work
just like in-process mode — fast and deterministic — but the state persists as
long as the node is running.

Deploy to it from another terminal:

```bash
npx hardhat run scripts/deploy.ts --network localhost
```

Add the network to your config:

```typescript
// hardhat.config.ts
export default defineConfig({
  plugins: [fhevmHardhatPlugin],
  solidity: "0.8.28",
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
    },
  },
});
```

**When to use it:** Frontend development, manual testing, debugging complex
flows where you want to inspect state between transactions, running CLI tasks
against deployed contracts.

**What it can't do:** Still mock FHE — no real encryption. State is gone when
you stop the node.

### Sepolia Testnet (Real FHE)

For final validation before mainnet, deploy to Zama's Sepolia integration where
real homomorphic encryption happens. This is the only way to verify that your
contract works with actual FHE — gas costs are realistic, latency is real, and
the coprocessor is the production infrastructure.

Configure it with Hardhat's secure variable system:

```bash
npx hardhat vars set SEPOLIA_PRIVATE_KEY
npx hardhat vars set INFURA_API_KEY
```

```typescript
import { vars } from "hardhat/config";

export default defineConfig({
  // ...
  networks: {
    sepolia: {
      url: "https://sepolia.infura.io/v3/" + vars.get("INFURA_API_KEY"),
      accounts: [vars.get("SEPOLIA_PRIVATE_KEY")],
    },
  },
});
```

```bash
npx hardhat run scripts/deploy.ts --network sepolia
```

**When to use it:** Pre-production validation, testing real FHE gas costs,
demo deployments, verifying that your contract works with the actual
coprocessor infrastructure.

**What to watch out for:** Slow (real network latency plus FHE computation time),
costs testnet ETH, not suitable for CI. Run your full test suite locally first
and only bring critical tests to Sepolia.

## Writing Deployment Scripts

A deployment script in v3 follows the same `network.connect()` pattern as tests:

```typescript
// scripts/deploy.ts
import { network } from "hardhat";

async function main() {
  const { ethers, fhevm } = await network.connect();
  const [deployer] = await ethers.getSigners();

  console.log("Deploying with account:", deployer.address);

  const contract = await ethers.deployContract("MyContract", deployer);
  await contract.waitForDeployment();
  const address = await contract.getAddress();

  await fhevm.assertCoprocessorInitialized(address, "MyContract");
  console.log("MyContract deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
```

For contracts with constructor arguments:

```typescript
const contract = await ethers.deployContract(
  "ConfidentialToken",
  ["Secret Token", "STKN"],
  deployer,
);
```

### Multi-Contract Deployments

When contracts depend on each other, deploy them in order and pass addresses:

```typescript
async function main() {
  const { ethers, fhevm } = await network.connect();
  const [deployer] = await ethers.getSigners();

  // Deploy the token first
  const token = await ethers.deployContract("ConfidentialERC20", deployer);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log("Token:", tokenAddress);

  // Deploy the vault, passing the token address
  const vault = await ethers.deployContract(
    "ConfidentialVault",
    [tokenAddress],
    deployer,
  );
  await vault.waitForDeployment();
  console.log("Vault:", await vault.getAddress());

  // Verify both
  await fhevm.assertCoprocessorInitialized(tokenAddress, "ConfidentialERC20");
  await fhevm.assertCoprocessorInitialized(
    await vault.getAddress(),
    "ConfidentialVault",
  );
}
```

## Choosing the Right Mode for Your Workflow

A typical development cycle looks like this:

1. **Write code and tests** → Run in Hardhat mode. Fast feedback, instant
   results. This is where you catch logic errors.

2. **Build a frontend** → Start Hardhat Node. Deploy your contracts, then point
   your frontend at `localhost:8545`. The state persists across page reloads.

3. **Validate before mainnet** → Deploy to Sepolia. Run your most critical
   tests against real FHE. This catches issues that only surface with real
   encryption — timing, gas limits, coprocessor behavior.

For CI/CD, always use Hardhat mode. It's fast, deterministic, and doesn't need
external services.

```bash
# In CI
npx hardhat compile
node --test "./test/**/*.test.ts"
```

No network setup, no secrets, no flakiness.

## Inspecting Coprocessor State

The plugin provides a few diagnostic tools. You can check the coprocessor
configuration for any deployed contract:

```bash
npx hardhat fhevm resolve-fhevm-config
```

Or verify that a specific contract is properly initialized:

```bash
npx hardhat fhevm check-fhevm-compatibility --address 0x...
```

From code, `fhevm.getRelayerMetadata()` returns addresses for the ACL,
coprocessor, KMS verifier, and other infrastructure contracts.

## Common Issues

**"Coprocessor not initialized"** — Your contract's constructor didn't call
`FHE.setFHEVM()`. If you're inheriting from `ZamaEthereumConfig`, this is handled
automatically. If not, add it to your constructor.

**Tests hang or timeout** — If you're running tests in parallel (the default for
`node --test`), add `--test-concurrency=1` to force sequential execution. The
mock coprocessor uses a global singleton, and concurrent tests can interfere
with each other.

**"Transaction reverted without a reason"** — Check that encrypted inputs were
created with the correct contract address and user address. Also verify that
the contract called `FHE.allowThis()` on any handles it needs to read later.

## What's Next

- **[Writing Custom Tasks](./04-custom-tasks.md)** — Build CLI tools for
  encrypting, decrypting, and interacting with deployed contracts.
- **[Writing Tests](./02-writing-tests.md)** — Deep dive into the encryption
  and decryption APIs.
