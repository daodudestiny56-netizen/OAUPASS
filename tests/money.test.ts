import { describe, expect, it } from "vitest";
import { feeKobo, formatNaira, koboToNaira, nairaToKobo } from "@/lib/money";

describe("money", () => {
  it("converts naira <-> kobo", () => {
    expect(nairaToKobo(100)).toBe(10000);
    expect(nairaToKobo(12.5)).toBe(1250);
    expect(koboToNaira(10000)).toBe(100);
  });
  it("formats naira", () => {
    expect(formatNaira(150000)).toBe("₦1,500");
    expect(formatNaira(1250)).toBe("₦12.50");
  });
  it("rounds fees down", () => {
    expect(feeKobo(100000, 100)).toBe(1000); // 1% of ₦1,000
    expect(feeKobo(999, 100)).toBe(9);
    expect(feeKobo(100000, 0)).toBe(0);
  });
});
