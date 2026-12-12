import { describe, expect, it } from "vitest";
import { HealthExportTotals, batches, isWantedLine, parseAttrs, pickSource, sourceOf } from "@/lib/modules/health/apple-export";

const WATCH = `&lt;&lt;HKDevice: 0x1&gt;, name:Apple Watch, manufacturer:Apple Inc., model:Watch, hardware:Watch6,1, software:10.1&gt;`;
const PHONE = `&lt;&lt;HKDevice: 0x2&gt;, name:iPhone, manufacturer:Apple Inc., model:iPhone, hardware:iPhone15,2, software:17.1&gt;`;
const rec = (type: string, value: number | string, start: string, opts: { unit?: string; source?: string; device?: string } = {}) =>
  ` <Record type="HKQuantityTypeIdentifier${type}" sourceName="${opts.source ?? "Venus’s Apple Watch"}" sourceVersion="10.1" unit="${opts.unit ?? "count"}" creationDate="${start}" startDate="${start}" endDate="${start}" value="${value}"${opts.device === "" ? "" : ` device="${opts.device ?? WATCH}"`}>`;
const watch = (type: string, v: number, start: string, unit = "count") => rec(type, v, start, { unit });
const phone = (type: string, v: number, start: string, unit = "count") => rec(type, v, start, { unit, source: "Venus’s iPhone", device: PHONE });

function load(lines: string[]) {
  const t = new HealthExportTotals();
  for (const l of lines) if (isWantedLine(l)) t.add(parseAttrs(l));
  return t;
}

describe("reading export lines", () => {
  it("reads attributes and unescapes the device", () => {
    const a = parseAttrs(watch("StepCount", 120, "2025-03-01 08:00:00 +0800"));
    expect(a.value).toBe("120");
    expect(a.sourceName).toBe("Venus’s Apple Watch");
    expect(a.device).toContain("model:Watch,");
    expect(sourceOf(a)).toBe("watch");
  });
  it("tells the iPhone, the Watch and other apps apart, falling back to the name", () => {
    expect(sourceOf(parseAttrs(phone("StepCount", 1, "2025-03-01 08:00:00 +0800")))).toBe("iphone");
    expect(sourceOf({ sourceName: "Mi Fitness", device: "<<HKDevice>, name:Scale, model:XMTZC05HM>" })).toBeNull();
    expect(sourceOf({ sourceName: "Mi Fitness" })).toBeNull();
    expect(sourceOf({ sourceName: "Venus’s Apple Watch" })).toBe("watch");
    expect(sourceOf({ sourceName: "Venus’s iPhone" })).toBe("iphone");
  });
  it("skips lines that are not wanted records", () => {
    expect(isWantedLine(`<Record type="HKCategoryTypeIdentifierSleepAnalysis" value="x"/>`)).toBe(false);
    expect(isWantedLine(`  <MetadataEntry key="HKWasUserEntered" value="1"/>`)).toBe(false);
    expect(isWantedLine(watch("StepCount", 1, "2025-03-01 08:00:00 +0800"))).toBe(true);
  });
});

describe("one source per day", () => {
  const t = load([
    // 1 Mar: Watch worn all day, iPhone also counting the same walk
    watch("StepCount", 6000, "2025-03-01 09:00:00 +0800"), watch("StepCount", 3000, "2025-03-01 18:00:00 +0800"),
    phone("StepCount", 7000, "2025-03-01 09:00:00 +0800"),
    watch("AppleExerciseTime", 20, "2025-03-01 09:00:00 +0800", "min"), watch("AppleExerciseTime", 12, "2025-03-01 18:00:00 +0800", "min"),
    watch("ActiveEnergyBurned", 400.4, "2025-03-01 09:00:00 +0800", "kcal"),
    watch("BasalEnergyBurned", 1300.3, "2025-03-01 09:00:00 +0800", "kcal"),
    phone("ActiveEnergyBurned", 999, "2025-03-01 09:00:00 +0800", "kcal"),
    // 2 Mar: no Watch, phone only (resting energy in kJ)
    phone("StepCount", 4200, "2025-03-02 10:00:00 +0800"),
    phone("BasalEnergyBurned", 5439.2, "2025-03-02 10:00:00 +0800", "kJ"),
    // 3 Mar: Watch on for the morning only, so the iPhone counted more; exercise only on the Watch
    watch("StepCount", 1500, "2025-03-03 08:00:00 +0800"), phone("StepCount", 8000, "2025-03-03 08:00:00 +0800"),
    watch("AppleExerciseTime", 15, "2025-03-03 08:00:00 +0800", "min"),
    // a third-party step counter is never used
    rec("StepCount", 50000, "2025-03-03 08:00:00 +0800", { source: "Some Pedometer", device: "" }),
  ]);
  const days = t.days();
  const day = (d: string) => days.find((x) => x.date === d)!;

  it("takes the Watch when it recorded more steps, with active + resting as total kcal", () => {
    expect(day("2025-03-01")).toMatchObject({ source: "watch", steps: 9000, exerciseMin: 32, activeKcal: 1701 });
  });
  it("takes the iPhone on a day without the Watch, converting kJ", () => {
    expect(day("2025-03-02")).toMatchObject({ source: "iphone", steps: 4200, exerciseMin: null, activeKcal: 1300 });
  });
  it("takes the iPhone when it counted more, and fills what it lacks from the Watch", () => {
    expect(day("2025-03-03")).toMatchObject({ source: "iphone", steps: 8000, exerciseMin: 15, activeKcal: null });
    expect(t.skippedSources.get("Some Pedometer")).toBe(1);
  });
  it("lists days oldest first and honours from/to", () => {
    expect(days.map((d) => d.date)).toEqual(["2025-03-01", "2025-03-02", "2025-03-03"]);
    expect(t.days({ from: "2025-03-02", to: "2025-03-02" }).map((d) => d.date)).toEqual(["2025-03-02"]);
  });
  it("uses the local date the record started on", () => {
    const late = load([phone("StepCount", 10, "2025-03-04 23:50:00 -0500")]);
    expect(late.days()[0].date).toBe("2025-03-04");
  });
  it("prefers the Watch on a tie only when it has data", () => {
    expect(pickSource({ watch: {}, iphone: { activeKcal: 5 } })).toBe("iphone");
    expect(pickSource({ watch: { exerciseMin: 5 }, iphone: {} })).toBe("watch");
  });
});

describe("records with no device", () => {
  it("go to the device their source name was seen with; unknown names are left out", () => {
    const t = load([
      // the newest iPhones write exercise minutes with no device, under the phone's own name
      rec("AppleExerciseTime", 1, "2026-10-31 12:00:00 +0800", { unit: "min", source: "🧝🏻‍♀️", device: "" }),
      rec("AppleExerciseTime", 1, "2026-10-31 12:01:00 +0800", { unit: "min", source: "🧝🏻‍♀️", device: "" }),
      rec("StepCount", 3000, "2026-10-31 12:00:00 +0800", { source: "🧝🏻‍♀️", device: PHONE }),
      rec("ActiveEnergyBurned", 40, "2026-10-31 12:00:00 +0800", { unit: "kcal", source: "Fitness", device: "" }),
    ]);
    expect(t.days()[0]).toMatchObject({ source: "iphone", steps: 3000, exerciseMin: 2, activeKcal: null });
    expect([...t.skippedSources]).toEqual([["Fitness", 1]]);
    expect(t.days()[0].exerciseMin).toBe(2); // calling days() again doesn't add them twice
  });
});

describe("weight, body fat and BMI", () => {
  const scale = (type: string, v: number, start: string, unit: string) => rec(type, v, start, { unit, source: "Mi Fitness", device: "" });
  const t = load([
    scale("BodyMass", 62.0, "2025-03-05 07:00:00 +0800", "kg"),
    scale("BodyMass", 61.6, "2025-03-05 21:00:00 +0800", "kg"),
    scale("BodyFatPercentage", 0.213, "2025-03-05 07:00:00 +0800", "%"),
    scale("BodyMassIndex", 22.04, "2025-03-05 07:00:00 +0800", "count"),
    scale("BodyMass", 136, "2025-03-06 07:00:00 +0800", "lb"),
  ]);
  it("keeps the day's latest reading from any source, in kg and percent", () => {
    expect(t.days()[0]).toMatchObject({ date: "2025-03-05", source: null, steps: null, weightKg: 61.6, bodyFatPct: 21.3, bmi: 22 });
    expect(t.days()[1].weightKg).toBe(61.69);
  });
  it("leaves them out with body: false", () => {
    expect(t.days({ body: false })).toEqual([]);
  });
});

describe("batches", () => {
  it("splits into the route's 400-day limit", () => {
    expect(batches(Array(801).fill(0)).map((b) => b.length)).toEqual([400, 400, 1]);
  });
});
