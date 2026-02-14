// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.28;

/**
 * Minimal E2E fixture contract that deliberately leaves the coprocessor
 * configuration storage uninitialized.
 */
contract TestFHENotInitialized {
    bytes32 private _value;

    function setValue(bytes32 value) external {
        _value = value;
    }
}
