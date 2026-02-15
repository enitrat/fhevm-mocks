# Writing FHEVM-Enabled Hardhat Tasks

You've deployed a contract and tested it. Now you want a convenient way to
interact with it from the command line — encrypt a value, call a function, read
and decrypt state. That's what Hardhat tasks are for.

A task is a CLI command registered with Hardhat. You run it with `npx hardhat
<task-name>`, and it gets access to the full Hardhat runtime including the
`fhevm` APIs.

## The One Thing to Remember

Tasks are different from tests in one important way: you must call
`fhevm.initializeCLIApi()` before using any FHEVM functionality. In tests, the
plugin sets this up automatically through the test lifecycle hooks. In tasks,
you're responsible for it.

Forget this call and you'll get cryptic errors about uninitialized state. Add it
early and move on:

```typescript
const { ethers, fhevm } = await network.connect();
await fhevm.initializeCLIApi();
```

## A Simple Task: Deploying a Contract

Let's start with the most basic useful task — deploying a contract and printing
its address:

```typescript
// hardhat.config.ts (or tasks/deploy.ts)
import { task } from "hardhat/config";
import { network } from "hardhat";

task("deploy-counter", "Deploy the Counter contract").setAction(async () => {
  const { ethers, fhevm } = await network.connect();
  await fhevm.initializeCLIApi();

  const [deployer] = await ethers.getSigners();
  const contract = await ethers.deployContract("Counter", deployer);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  await fhevm.assertCoprocessorInitialized(address, "Counter");

  console.log("Counter deployed to:", address);
});
```

```bash
npx hardhat deploy-counter
# Counter deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
```

Nothing FHE-specific so far — just a normal deployment task with the
coprocessor check.

## Adding Parameters

Tasks become useful when they accept arguments. Let's write a task that
encrypts a value and sends it to a deployed contract:

```typescript
import { task } from "hardhat/config";
import { network } from "hardhat";

task("store-value", "Encrypt and store a value")
  .addParam("contract", "The contract address")
  .addParam("value", "The plaintext value to encrypt")
  .setAction(async (args) => {
    const { ethers, fhevm } = await network.connect();
    await fhevm.initializeCLIApi();

    const [user] = await ethers.getSigners();
    const contract = await ethers.getContractAt("ValueStore", args.contract);

    // Encrypt the value
    const input = fhevm.createEncryptedInput(args.contract, user.address);
    input.add32(parseInt(args.value));
    const { handles, inputProof } = await input.encrypt();

    // Send it to the contract
    const tx = await contract.store(handles[0], inputProof);
    await tx.wait();

    console.log("Stored encrypted value", args.value, "in", args.contract);
  });
```

```bash
npx hardhat store-value --contract 0x5Fb... --value 42
```

And a companion task to decrypt and read it back:

```typescript
import { FhevmType } from "@fhevm/mock-utils";

task("read-value", "Decrypt and display the stored value")
  .addParam("contract", "The contract address")
  .setAction(async (args) => {
    const { ethers, fhevm } = await network.connect();
    await fhevm.initializeCLIApi();

    const [user] = await ethers.getSigners();
    const contract = await ethers.getContractAt("ValueStore", args.contract);

    const encryptedValue = await contract.value();
    const clear = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      encryptedValue,
      args.contract,
      user,
    );

    console.log("Stored value:", clear.toString());
  });
```

```bash
npx hardhat read-value --contract 0x5Fb...
# Stored value: 42
```

Now you have a pair of CLI tools: one to encrypt and store, another to decrypt
and read. These work against any running network — local, Hardhat Node, or
Sepolia.

## A More Complete Example: Token Operations

Here's a task that mints confidential tokens, showing a realistic multi-step
interaction:

```typescript
task("mint-tokens", "Mint encrypted tokens to an address")
  .addParam("token", "The token contract address")
  .addParam("to", "Recipient address")
  .addParam("amount", "Amount to mint")
  .setAction(async (args) => {
    const { ethers, fhevm } = await network.connect();
    await fhevm.initializeCLIApi();

    const [minter] = await ethers.getSigners();
    const token = await ethers.getContractAt(
      "ConfidentialERC20Mintable",
      args.token,
    );

    console.log("Minting", args.amount, "tokens to", args.to);

    // Encrypt the mint amount
    const input = fhevm.createEncryptedInput(args.token, minter.address);
    input.add64(BigInt(args.amount));
    const { handles, inputProof } = await input.encrypt();

    // Call the mint function
    const tx = await token.mint(args.to, handles[0], inputProof);
    const receipt = await tx.wait();
    console.log("Transaction:", receipt.hash);

    // Verify the balance (if we have permission)
    try {
      const encryptedBalance = await token.balanceOf(args.to);
      const balance = await fhevm.userDecryptEuint(
        FhevmType.euint64,
        encryptedBalance,
        args.token,
        minter,
      );
      console.log("New balance:", balance.toString());
    } catch {
      console.log("(Cannot decrypt balance — no ACL permission for this signer)");
    }
  });
```

Notice how the task handles the case where decryption might fail — the minter
might not have ACL permission to read the recipient's balance. That's not a bug,
it's the access control working as designed.

## Organizing Tasks in Separate Files

As your project grows, you'll want to move tasks out of `hardhat.config.ts` and
into their own files:

```
project/
├── tasks/
│   ├── deploy.ts        # deploy-counter, deploy-token
│   ├── counter.ts       # counter:increment, counter:read
│   └── token.ts         # mint-tokens, transfer-tokens, check-balance
└── hardhat.config.ts
```

Import them from the config:

```typescript
// hardhat.config.ts
import { defineConfig } from "hardhat/config";
import fhevmHardhatPlugin from "@fhevm/hardhat-plugin-v3";

import "./tasks/deploy";
import "./tasks/counter";
import "./tasks/token";

export default defineConfig({
  plugins: [fhevmHardhatPlugin],
  solidity: "0.8.28",
});
```

Use colons or prefixes to namespace related tasks:

```bash
npx hardhat counter:increment --contract 0x...
npx hardhat counter:read --contract 0x...
```

## Built-in FHEVM Tasks

The plugin ships with several tasks under the `fhevm` scope. You've already
seen some of them:

**`fhevm setup`** — Initialize FHEVM dependencies in your project.

**`fhevm install-solidity`** — Install the `@fhevm/solidity` configuration
files. Pass `--ignoreCache` to force a fresh install.

**`fhevm user-decrypt`** — Decrypt a handle from the CLI:
```bash
npx hardhat fhevm user-decrypt \
  --type euint32 \
  --handle 0xabcd... \
  --user 0x1234... \
  --contract 0x5678...
```

**`fhevm public-decrypt`** — Decrypt a publicly readable handle:
```bash
npx hardhat fhevm public-decrypt --type euint32 --handle 0xabcd...
```

**`fhevm check-fhevm-compatibility`** — Verify that a deployed contract has its
coprocessor properly initialized:
```bash
npx hardhat fhevm check-fhevm-compatibility --address 0x...
```

**`fhevm resolve-fhevm-config`** — Display the coprocessor infrastructure
addresses (ACL, KMS verifier, etc.):
```bash
npx hardhat fhevm resolve-fhevm-config
```

These built-in tasks are useful for quick operations without writing code. For
anything you'll run more than once, write a custom task.

## Common Mistakes

**Forgetting `initializeCLIApi()`** — The most common one. Your task will fail
with confusing errors about uninitialized state. Always call it right after
`network.connect()`.

**Not waiting for transactions** — If you read state immediately after sending a
transaction without `await tx.wait()`, you might get stale data:

```typescript
// Wrong
await contract.increment();
const count = await contract.count(); // might be the old value

// Right
const tx = await contract.increment();
await tx.wait();
const count = await contract.count(); // guaranteed to be up to date
```

**Hardcoding network assumptions** — Write tasks that work across all three
modes. Don't assume `localhost` — let the `--network` flag handle routing:

```bash
npx hardhat deploy-counter                    # in-process (default)
npx hardhat deploy-counter --network localhost # persistent local node
npx hardhat deploy-counter --network sepolia   # real testnet
```

## What's Next

- **[Getting Started](./01-getting-started.md)** — Review installation and setup
  if you need a refresher.
- **[Writing Tests](./02-writing-tests.md)** — The encryption and decryption
  APIs work the same way in tasks and tests.
- **[Deploying and Testing](./03-deploying-and-testing.md)** — Understand the
  three runtime modes your tasks can target.
