import type { MinimalProvider } from "@fhevm/mock-utils";

let latestProvider: MinimalProvider | undefined;

/**
 * Returns the most recent provider seen by the network hook lifecycle.
 */
export function getLatestProvider(): MinimalProvider | undefined {
  return latestProvider;
}

/**
 * Stores the most recent provider used by a network connection.
 */
export function setLatestProvider(provider: MinimalProvider): void {
  latestProvider = provider;
}

/**
 * Clears the tracked provider.
 *
 * When `provider` is provided, the tracked value is only cleared if it matches.
 * This avoids dropping a newer provider when an older connection closes later.
 */
export function clearLatestProvider(provider?: MinimalProvider): void {
  if (provider !== undefined && latestProvider !== provider) {
    return;
  }

  latestProvider = undefined;
}
