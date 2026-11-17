import { describe, expect, it } from "vitest";
import { optionalDecimal } from "@/lib/ingest";

describe("health decimals", () => {
  it("reads numbers and text with units", () => {
    expect(optionalDecimal.parse("62.4 kg")).toBe(62.4);
    expect(optionalDecimal.parse(21.3)).toBe(21.3);
    expect(optionalDecimal.parse("")).toBeNull();
    expect(optionalDecimal.parse(undefined)).toBeNull();
  });
});
