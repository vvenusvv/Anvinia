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

describe("health ingest days", () => {
  it("days parses a list of dated entries", () => {
    const b = HealthBody.parse({ days: [{ date: "2026-01-03", exerciseMin: "20", weightKg: "61.2 kg" }] });
    expect(b.days![0]).toMatchObject({ date: "2026-01-03", exerciseMin: 20, weightKg: 61.2 });
  });
  it("days rejects non-ISO dates", () => {
    expect(HealthBody.safeParse({ days: [{ date: "3 Jan 2026" }] }).success).toBe(false);
    expect(HealthBody.safeParse({ days: [{ exerciseMin: 5 }] }).success).toBe(false);
  });
  it("days is capped at 400", () => {
    expect(HealthBody.safeParse({ days: Array(401).fill({ date: "2026-01-01" }) }).success).toBe(false);
  });
});

import { pickFromDevices } from "@/lib/modules/health/apple-export";

describe("health ingest per-device figures", () => {
  it("parses watch and iphone fields sent as text", () => {
    const b = HealthBody.parse({ watchSteps: "8,200", iphoneSteps: "9100", watchRestingKcal: "1500 kcal" });
    expect(b).toMatchObject({ watchSteps: 8200, iphoneSteps: 9100, watchRestingKcal: 1500, iphoneActiveKcal: null });
  });
  it("returns null for an older single-source Shortcut", () => {
    expect(pickFromDevices(HealthBody.parse({ steps: 9000, activeKcal: 2100 }))).toBeNull();
  });
  it("keeps the Watch on a day it recorded more steps, with total kcal from the Watch", () => {
    const b = HealthBody.parse({
      watchSteps: 11000, iphoneSteps: 6000, watchExerciseMin: 45, iphoneExerciseMin: 10,
      watchActiveKcal: 600, iphoneActiveKcal: 250, watchRestingKcal: 1550, iphoneRestingKcal: 1500,
    });
    expect(pickFromDevices(b)).toEqual({ source: "watch", steps: 11000, exerciseMin: 45, activeKcal: 2150 });
  });
  it("takes the iPhone on a day the Watch was off, filling gaps from the Watch", () => {
    const b = HealthBody.parse({ watchSteps: 300, iphoneSteps: 7000, watchExerciseMin: 5, iphoneActiveKcal: 200, iphoneRestingKcal: 1400 });
    expect(pickFromDevices(b)).toEqual({ source: "iphone", steps: 7000, exerciseMin: 5, activeKcal: 1600 });
  });
  it("uses the device with any figures when neither has steps", () => {
    expect(pickFromDevices(HealthBody.parse({ iphoneRestingKcal: 1400 }))).toMatchObject({ source: "iphone", steps: null, activeKcal: 1400 });
  });
});
