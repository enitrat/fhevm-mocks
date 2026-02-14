// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import { FHE, ebool, euint8, externalEuint8 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract TestOperatorGe is ZamaEthereumConfig {
    ebool public resEbool;

    constructor() {}

    function ge_euint8_euint8(externalEuint8 a, externalEuint8 b, bytes calldata inputProof) external {
        euint8 aProc = FHE.fromExternal(a, inputProof);
        euint8 bProc = FHE.fromExternal(b, inputProof);
        ebool result = FHE.ge(aProc, bProc);

        FHE.allowThis(result);
        FHE.allow(result, msg.sender);
        resEbool = result;
    }
}
