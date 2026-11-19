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

import { HealthBody } from "@/lib/ingest";

describe("health ingest body", () => {
  it("reads exercise minutes and ignores fields the Shortcut no longer sends", () => {
    const b = HealthBody.parse({ exerciseMin: "32", steps: 9000, sleepMin: 400, workouts: [] });
    expect(b.exerciseMin).toBe(32);
    expect(b).not.toHaveProperty("sleepMin");
    expect(b).not.toHaveProperty("workouts");
  });
});
