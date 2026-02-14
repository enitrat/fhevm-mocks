import type { HardhatUserConfig } from "hardhat/types/config";
import type { ConfigHooks } from "hardhat/types/hooks";

const extendUserConfig: ConfigHooks["extendUserConfig"] = async (
  config: HardhatUserConfig,
  next,
): Promise<HardhatUserConfig> => next(config);

export default async function configHookHandlersFactory(): Promise<
  Partial<ConfigHooks>
> {
  return {
    extendUserConfig,
  };
}
