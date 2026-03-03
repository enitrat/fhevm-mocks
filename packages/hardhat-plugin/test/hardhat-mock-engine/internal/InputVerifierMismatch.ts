// MRE: Mock coprocessor does not validate contractAddress in input proofs.
//
// The `EncryptSingleValue` contract calls `FHE.fromExternal(handle, proof)`.
// On-chain, `msg.sender` (= EncryptSingleValue's address) becomes the
// `contractAddress` in the EIP712 digest verified by InputVerifier.
//
// This test encrypts with a WRONG contractAddress (a random address instead
// of the actual contract). In production this would revert with
// `SignaturesVerificationFailed` because the EIP712 digest wouldn't match.
// In the mock environment, it passes silently.

import { FhevmType } from "@fhevm/mock-utils";
import { expect } from "chai";
import * as hre from "hardhat";

describe("InputVerifier contractAddress mismatch (MRE)", function () {
  it("should revert when encrypting with wrong contractAddress — but doesn't in mock", async function () {
    const [alice] = await hre.ethers.getSigners();

    // Deploy a simple contract that calls FHE.fromExternal
    const factory = await hre.ethers.getContractFactory("EncryptSingleValue");
    const contract = await factory.connect(alice).deploy();
    await contract.waitForDeployment();
    const contractAddress = await contract.getAddress();

    // Use a completely WRONG address for encryption (random address)
    const wrongAddress = "0x000000000000000000000000000000000000dEaD";

    // Encrypt with the wrong contractAddress
    const input = hre.fhevm.createEncryptedInput(wrongAddress, alice.address);
    input.add32(42);
    const enc = await input.encrypt();

    // This SHOULD revert because the inputProof was signed for 0xdEaD,
    // but the contract calling FHE.fromExternal is at `contractAddress`.
    // In production: SignaturesVerificationFailed
    // In mock: passes silently ← THIS IS THE BUG
    const tx = await contract.connect(alice).initialize(enc.handles[0], enc.inputProof);
    await tx.wait();

    // If we get here, the mock didn't catch the mismatch.
    // Verify the value was actually stored (proving the mock processed it).
    const stored = await contract.encryptedUint32();
    expect(stored).to.not.equal(hre.ethers.ZeroHash);

    // For reference: the correct usage would be:
    //   hre.fhevm.createEncryptedInput(contractAddress, alice.address)
    // where contractAddress is the address of the contract calling FHE.fromExternal.
    console.log(`\n  ⚠️  Bug confirmed: encrypted with ${wrongAddress}`);
    console.log(`      but FHE.fromExternal was called by ${contractAddress}`);
    console.log(`      Mock accepted it. Production would revert.\n`);
  });
});
