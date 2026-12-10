import { describe, expect, it } from "vitest";
import {
  currentWindow,
  dailyColourAndWord,
  rotatingCode,
  signSticker,
  verifyRotatingCode,
  verifySticker,
} from "@/lib/signing";

const S = "test-sticker-secret";

describe("stickers", () => {
  it("verifies a valid sticker", async () => {
    const st = await signSticker(S, "BUS-14", 1);
    expect(await verifySticker(S, st)).toEqual({ code: "BUS-14", version: 1 });
  });
  it("rejects a tampered code, version, or signature", async () => {
    const st = await signSticker(S, "BUS-14", 1);
    expect(await verifySticker(S, st.replace("BUS-14", "BUS-15"))).toBeNull();
    expect(await verifySticker(S, st.replace(".v1.", ".v2."))).toBeNull();
    expect(await verifySticker(S, st.slice(0, -1) + "x")).toBeNull();
  });
  it("rejects another secret and malformed input", async () => {
    const st = await signSticker("other", "M-0231", 1);
    expect(await verifySticker(S, st)).toBeNull();
    expect(await verifySticker(S, "garbage")).toBeNull();
  });
});

describe("daily colour and word", () => {
  it("is deterministic per date and varies across days", async () => {
    const a = await dailyColourAndWord("d", "2026-12-12");
    const b = await dailyColourAndWord("d", "2026-12-12");
    expect(a).toEqual(b);
    const days = new Set<string>();
    for (let d = 1; d <= 20; d++) {
      const x = await dailyColourAndWord("d", `2026-12-${String(d).padStart(2, "0")}`);
      days.add(`${x.colour.name}-${x.word}`);
    }
    expect(days.size).toBeGreaterThan(5);
  });
});

describe("rotating code", () => {
  const now = Date.parse("2026-12-12T10:00:00Z");
  const w = currentWindow(now);
  it("accepts the current window and ±1", async () => {
    for (const d of [-1, 0, 1]) {
      expect(await verifyRotatingCode("p", await rotatingCode("p", w + d), w + d, now)).toBe(true);
    }
  });
  it("rejects stale windows and a wrong secret", async () => {
    expect(await verifyRotatingCode("p", await rotatingCode("p", w - 2), w - 2, now)).toBe(false);
    expect(await verifyRotatingCode("p", await rotatingCode("other", w), w, now)).toBe(false);
  });
});
