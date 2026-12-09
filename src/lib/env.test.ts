import { afterEach, describe, expect, it, vi } from "vitest";
import { getLogLevel } from "./env";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());

describe("build-time environment", () => {
  it("defaults the log level without any configuration", () => {
    vi.stubEnv("LOG_LEVEL", undefined);
    expect(getLogLevel()).toBe("info");
  });

  it("rejects an invalid log level without echoing its value", () => {
    vi.stubEnv("LOG_LEVEL", "sensitive-test-value");
    expect(() => getLogLevel()).toThrow("LOG_LEVEL");
    expect(() => getLogLevel()).not.toThrow("sensitive-test-value");
  });
});
