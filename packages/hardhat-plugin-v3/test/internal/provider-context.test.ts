import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";

import {
  clearLatestProvider,
  getLatestProvider,
  setLatestProvider,
} from "../../src/internal/provider-context.ts";

describe("provider context", () => {
  afterEach(() => {
    clearLatestProvider();
  });

  it("stores and returns the latest provider", () => {
    const provider = {
      async send() {
        return undefined;
      },
    };

    setLatestProvider(provider);

    assert.equal(getLatestProvider(), provider);
  });

  it("clears the latest provider when no argument is provided", () => {
    const provider = {
      async send() {
        return undefined;
      },
    };

    setLatestProvider(provider);
    clearLatestProvider();

    assert.equal(getLatestProvider(), undefined);
  });

  it("keeps the latest provider when clearing a different provider", () => {
    const latestProvider = {
      async send() {
        return undefined;
      },
    };
    const olderProvider = {
      async send() {
        return undefined;
      },
    };

    setLatestProvider(latestProvider);
    clearLatestProvider(olderProvider);

    assert.equal(getLatestProvider(), latestProvider);
  });

  it("clears the latest provider when clearing the matching provider", () => {
    const provider = {
      async send() {
        return undefined;
      },
    };

    setLatestProvider(provider);
    clearLatestProvider(provider);

    assert.equal(getLatestProvider(), undefined);
  });
});
