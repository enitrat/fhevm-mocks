// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestOperatorAnd is ZamaEthereumConfig {
    euint8 public resEuint8;

    constructor() {}

    function and_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        euint8 result = FHE.and(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEuint8 = result;
    }
}
