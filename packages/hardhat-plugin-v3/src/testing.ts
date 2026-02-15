import type { MockCoprocessor } from "@fhevm/mock-utils";
import {
  clearActiveMockCoprocessor as clearInternalActiveMockCoprocessor,
  getActiveMockCoprocessor as getInternalActiveMockCoprocessor,
  setActiveMockCoprocessor as setInternalActiveMockCoprocessor,
} from "./internal/mock-coprocessor-context.js";

/**
 * Registers the active mock coprocessor for test-driven decrypt flows.
 */
export function setActiveMockCoprocessor(
  mockCoprocessor: MockCoprocessor | undefined,
): void {
  setInternalActiveMockCoprocessor(mockCoprocessor);
}

/**
 * Clears the active mock coprocessor used by test helpers.
 */
export function clearActiveMockCoprocessor(): void {
  clearInternalActiveMockCoprocessor();
}

/**
 * Reads the active mock coprocessor currently bound to test helpers.
 */
export function getActiveMockCoprocessor(): MockCoprocessor | undefined {
  return getInternalActiveMockCoprocessor();
}
