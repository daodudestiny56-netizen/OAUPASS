import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { env } from "@/lib/env";

const names = ["SESSION_SECRET", "STICKER_SECRET", "DAILY_SECRET"] as const;
const previous = new Map<string, string | undefined>();
const mutableEnv = process.env as unknown as Record<string, string | undefined>;

function setEnv(name: string, value: string | undefined) {
  if (value === undefined) delete mutableEnv[name];
  else mutableEnv[name] = value;
}

beforeAll(() => {
  for (const name of names) previous.set(name, process.env[name]);
});

afterEach(() => {
  setEnv("NODE_ENV", "test");
  for (const name of names) {
    const value = previous.get(name);
    setEnv(name, value);
  }
});

describe("production secrets", () => {
  it("rejects missing or short secrets in production", () => {
    setEnv("NODE_ENV", "production");
    setEnv("SESSION_SECRET", undefined);
    expect(() => env.sessionSecret).toThrow(/SESSION_SECRET.*32 characters/);

    setEnv("SESSION_SECRET", "x".repeat(31));
    expect(() => env.sessionSecret).toThrow(/SESSION_SECRET.*32 characters/);
  });

  it("accepts distinct 32-character secrets in production", () => {
    setEnv("NODE_ENV", "production");
    setEnv("SESSION_SECRET", "s".repeat(32));
    setEnv("STICKER_SECRET", "t".repeat(32));
    setEnv("DAILY_SECRET", "d".repeat(32));

    expect(env.sessionSecret).toHaveLength(32);
    expect(env.stickerSecret).toHaveLength(32);
    expect(env.dailySecret).toHaveLength(32);
  });
});
