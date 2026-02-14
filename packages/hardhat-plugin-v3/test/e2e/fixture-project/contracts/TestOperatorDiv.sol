// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestOperatorDiv is ZamaEthereumConfig {
    euint8 public resEuint8;

    constructor() {}

    function div_euint8_uint8(externalEuint8 a, uint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        uint8 bProc = b;
        euint8 result = FHE.div(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }
}
