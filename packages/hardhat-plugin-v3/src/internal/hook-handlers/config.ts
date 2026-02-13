import type { HardhatUserConfig } from "hardhat/types/config";
import type { ConfigHooks } from "hardhat/types/hooks";

export default async function configHookHandlersFactory(): Promise<
  Partial<ConfigHooks>
> {
  return {
    extendUserConfig,
  };
}

export const extendUserConfig: ConfigHooks["extendUserConfig"] = async (
  config: HardhatUserConfig,
  next,
): Promise<HardhatUserConfig> => next(config);
