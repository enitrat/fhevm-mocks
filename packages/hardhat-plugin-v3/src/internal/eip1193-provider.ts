import type { MinimalProvider } from "@fhevm/mock-utils";

import { HardhatFhevmError } from "../error.js";

type Eip1193RequestArguments = {
  readonly method: string;
  readonly params?: readonly unknown[] | Record<string, unknown>;
};

type Eip1193Provider = {
  request(requestArguments: Eip1193RequestArguments): Promise<unknown>;
};

type ToEip1193ProviderOptions = {
  readonly operationName: string;
};

export function toEip1193Provider(
  provider: MinimalProvider,
  options: ToEip1193ProviderOptions,
): Eip1193Provider {
  if ("request" in provider && typeof provider["request"] === "function") {
    return {
      request: async (requestArguments) => provider["request"](requestArguments),
    };
  }

  if ("send" in provider && typeof provider["send"] === "function") {
    return {
      request: async (requestArguments) => {
        const params = requestArguments["params"];
        const normalizedParams = Array.isArray(params)
          ? [...params]
          : params === undefined
            ? []
            : [params];
        return provider["send"](requestArguments["method"], normalizedParams);
      },
    };
  }

  throw new HardhatFhevmError(
    `Expected provider.request(...) or provider.send(...) for ${options["operationName"]}`,
  );
}
