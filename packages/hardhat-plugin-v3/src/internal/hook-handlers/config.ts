import type {
  ConfigurationVariableResolver,
  HardhatConfig,
  HardhatUserConfig,
} from "hardhat/types/config";
import type { ConfigHooks } from "hardhat/types/hooks";

const extendUserConfig: ConfigHooks["extendUserConfig"] = async (
  config: HardhatUserConfig,
  next,
): Promise<HardhatUserConfig> => next(config);

const validateUserConfig: ConfigHooks["validateUserConfig"] = async (
  _config: HardhatUserConfig,
) => [];

const resolveUserConfig: ConfigHooks["resolveUserConfig"] = async (
  userConfig: HardhatUserConfig,
  resolveConfigurationVariable: ConfigurationVariableResolver,
  next,
): Promise<HardhatConfig> => next(userConfig, resolveConfigurationVariable);

export default async function configHookHandlersFactory(): Promise<
  Partial<ConfigHooks>
> {
  return {
    extendUserConfig,
    validateUserConfig,
    resolveUserConfig,
  };
}
