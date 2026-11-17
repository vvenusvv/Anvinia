import { describe, expect, it } from "vitest";
import { converter } from "@/lib/integrations/fx";

describe("currency conversion", () => {
  const conv = converter("USD", { JPY: 150, GBP: 0.8 });
  it("leaves home-currency and unset amounts alone", () => {
    expect(conv("12.50", "USD")).toBe(12.5);
    expect(conv("12.50", null)).toBe(12.5);
  });
  it("divides by the rate per home unit", () => {
    expect(conv("3000", "JPY")).toBe(20);
    expect(conv(8, "GBP")).toBe(10);
  });
  it("returns null when the rate is unknown", () => {
    expect(conv(5, "XYZ")).toBeNull();
  });
});
