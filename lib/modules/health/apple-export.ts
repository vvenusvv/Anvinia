// Turns the records of an Apple Health export (export.xml) into one row per day for /api/ingest/health.
// Pure logic, no file or network access, so it can be tested; scripts/import-health-xml.ts does the I/O.

export type Source = "watch" | "iphone";
type Metric = "steps" | "exerciseMin" | "activeKcal" | "restingKcal";
type BodyMetric = "weightKg" | "bodyFatPct" | "bmi";

const SUMMED: Record<string, Metric> = {
  HKQuantityTypeIdentifierStepCount: "steps",
  HKQuantityTypeIdentifierAppleExerciseTime: "exerciseMin",
  HKQuantityTypeIdentifierActiveEnergyBurned: "activeKcal",
  HKQuantityTypeIdentifierBasalEnergyBurned: "restingKcal",
};
const LATEST: Record<string, BodyMetric> = {
  HKQuantityTypeIdentifierBodyMass: "weightKg",
  HKQuantityTypeIdentifierBodyFatPercentage: "bodyFatPct",
  HKQuantityTypeIdentifierBodyMassIndex: "bmi",
};

export type HealthImportDay = {
  date: string;
  source: Source | null; // which device the day's steps and activity came from
  steps: number | null;
  exerciseMin: number | null;
  activeKcal: number | null; // total kcal (active + resting); the key is kept for the ingest route
  weightKg: number | null;
  bodyFatPct: number | null;
  bmi: number | null;
};

/** Quick filter so the script only parses lines that can matter. */
export const isWantedLine = (line: string) =>
  line.includes("<Record ") && /type="HKQuantityTypeIdentifier(StepCount|AppleExerciseTime|ActiveEnergyBurned|BasalEnergyBurned|BodyMass|BodyFatPercentage|BodyMassIndex)"/.test(line);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const unescape = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENTITIES[e] ?? m);

/** Attributes of the first tag on a line, e.g. `<Record type="…" value="12"/>`. */
export function parseAttrs(line: string): Record<string, string> {
  const start = line.indexOf("<");
  const end = line.indexOf(">", start);
  const tag = line.slice(start, end === -1 ? undefined : end);
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([\w:]+)="([^"]*)"/g)) out[m[1]] = unescape(m[2]);
  return out;
}

/** Watch or iPhone, from the record's device ("model:Watch") or else its source name. Other apps return null. */
export function sourceOf(a: Record<string, string>): Source | null {
  const model = /model:([^,>]+)/.exec(a.device ?? "")?.[1]?.trim();
  if (model === "Watch") return "watch";
  if (model === "iPhone") return "iphone";
  if (model) return null; // e.g. a scale or another app's device
  const name = a.sourceName ?? "";
  if (/watch/i.test(name)) return "watch";
  if (/iphone/i.test(name)) return "iphone";
  return null;
}

/** The local day a record starts on. Apple writes "2025-03-01 07:12:00 +0800", already in the time zone of the moment. */
export const localDate = (startDate: string) => startDate.slice(0, 10);

const toIso = (d: string) => d.replace(" ", "T").replace(/ ([+-]\d{2})(\d{2})$/, "$1:$2");

function convert(type: string, unit: string, value: number): number {
  if (unit === "kJ") return value / 4.184;
  if (unit === "lb") return value * 0.45359237;
  if (unit === "g") return value / 1000;
  if (unit === "hr") return value * 60;
  if (unit === "s") return value / 60;
  if (type === "HKQuantityTypeIdentifierBodyFatPercentage" && value <= 1) return value * 100; // Health stores 0.213 for 21.3 %
  return value; // count, min, kcal, Cal, kg, %
}

type Sums = Partial<Record<Metric, number>>;
type Reading = { at: number; value: number };

export class HealthExportTotals {
  private sums = new Map<string, Record<Source, Sums>>();
  private body = new Map<string, Partial<Record<BodyMetric, Reading>>>();
  private nameSource = new Map<string, Source>(); // source names seen with a Watch or iPhone device
  private unplaced = new Map<string, [number, number]>(); // "name\ndate\nmetric" -> [sum, records], for records with no device
  records = 0;
  skippedSources = new Map<string, number>(); // apps whose activity records were left out, with record counts

  private addSum(date: string, src: Source, metric: Metric, v: number) {
    let day = this.sums.get(date);
    if (!day) this.sums.set(date, (day = { watch: {}, iphone: {} }));
    day[src][metric] = (day[src][metric] ?? 0) + v;
  }

  /** Places device-less records under the device their source name was seen with; the rest count as other apps. */
  private place() {
    for (const [key, [v, n]] of this.unplaced) {
      const [name, date, metric] = key.split("\n") as [string, string, Metric];
      const src = this.nameSource.get(name);
      if (src) this.addSum(date, src, metric, v);
      else this.skippedSources.set(name, (this.skippedSources.get(name) ?? 0) + n);
    }
    this.unplaced.clear();
  }

  add(a: Record<string, string>) {
    const type = a.type, value = Number(a.value);
    if (!type || !a.startDate || !Number.isFinite(value)) return;
    const date = localDate(a.startDate);
    const v = convert(type, a.unit ?? "", value);
    const metric = SUMMED[type];
    if (metric) {
      const name = a.sourceName || "unknown";
      const src = sourceOf(a);
      if (src) {
        if (a.device) this.nameSource.set(name, src);
        this.addSum(date, src, metric, v);
      } else {
        // No device and a name like "🧝" (the phone's own name): keep it until the name's device is known from its other records.
        const key = `${name}\n${date}\n${metric}`;
        const [sum, n] = this.unplaced.get(key) ?? [0, 0];
        this.unplaced.set(key, [sum + v, n + 1]);
      }
      this.records++;
      return;
    }
    const bm = LATEST[type];
    if (bm) {
      if (v <= 0) return;
      const at = Date.parse(toIso(a.startDate));
      let day = this.body.get(date);
      if (!day) this.body.set(date, (day = {}));
      const prev = day[bm];
      if (!prev || at >= prev.at) day[bm] = { at, value: v };
      this.records++;
    }
  }

  /** One row per day, oldest first. `from`/`to` are inclusive yyyy-mm-dd bounds. */
  days(opts: { from?: string; to?: string; body?: boolean } = {}): HealthImportDay[] {
    this.place();
    const body = opts.body ?? true;
    const dates = new Set([...this.sums.keys(), ...(body ? this.body.keys() : [])]);
    const out: HealthImportDay[] = [];
    for (const date of [...dates].sort()) {
      if ((opts.from && date < opts.from) || (opts.to && date > opts.to)) continue;
      const s = this.sums.get(date);
      const b = body ? this.body.get(date) : undefined;
      const row: HealthImportDay = { date, source: null, steps: null, exerciseMin: null, activeKcal: null, weightKg: null, bodyFatPct: null, bmi: null };
      if (s) {
        const src = pickSource(s);
        const other: Source = src === "watch" ? "iphone" : "watch";
        const get = (m: Metric) => s[src][m] ?? s[other][m]; // the chosen device first, the other for what it lacks
        row.source = src;
        row.steps = round(get("steps"));
        row.exerciseMin = round(get("exerciseMin"));
        const active = get("activeKcal"), resting = get("restingKcal");
        row.activeKcal = active == null && resting == null ? null : Math.round((active ?? 0) + (resting ?? 0));
      }
      if (b) {
        row.weightKg = b.weightKg ? +b.weightKg.value.toFixed(2) : null;
        row.bodyFatPct = b.bodyFatPct ? +b.bodyFatPct.value.toFixed(1) : null;
        row.bmi = b.bmi ? +b.bmi.value.toFixed(1) : null;
      }
      if (Object.entries(row).some(([k, v]) => k !== "date" && k !== "source" && v != null)) out.push(row);
    }
    return out;
  }
}

const round = (v: number | undefined) => (v == null ? null : Math.round(v));

/** The device that recorded more steps that day; with no steps from either, the one with any activity (Watch first). */
export function pickSource(s: Record<Source, Sums>): Source {
  const w = s.watch.steps ?? 0, p = s.iphone.steps ?? 0;
  if (w !== p) return w > p ? "watch" : "iphone";
  return Object.keys(s.watch).length || !Object.keys(s.iphone).length ? "watch" : "iphone";
}

/** Splits rows into the route's 400-day batches. */
export function batches<T>(rows: T[], size = 400): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

type DeviceBody = Partial<Record<`${Source}${"Steps" | "ExerciseMin" | "ActiveKcal" | "RestingKcal"}`, number | null>>;

/**
 * Picks one device's day from the nightly Shortcut's per-device figures, with the importer's rule.
 * Returns null when no per-device figure was sent (an older Shortcut), so the plain fields are used.
 */
export function pickFromDevices(b: DeviceBody): { source: Source; steps: number | null; exerciseMin: number | null; activeKcal: number | null } | null {
  const sums: Record<Source, Sums> = { watch: {}, iphone: {} };
  const keys: [Metric, string][] = [["steps", "Steps"], ["exerciseMin", "ExerciseMin"], ["activeKcal", "ActiveKcal"], ["restingKcal", "RestingKcal"]];
  let any = false;
  for (const src of ["watch", "iphone"] as const) {
    for (const [metric, suffix] of keys) {
      const v = b[`${src}${suffix}` as keyof DeviceBody];
      if (v != null) { sums[src][metric] = v; any = true; }
    }
  }
  if (!any) return null;
  const src = pickSource(sums);
  const other: Source = src === "watch" ? "iphone" : "watch";
  const get = (m: Metric) => sums[src][m] ?? sums[other][m];
  const active = get("activeKcal"), resting = get("restingKcal");
  return {
    source: src,
    steps: round(get("steps")),
    exerciseMin: round(get("exerciseMin")),
    activeKcal: active == null && resting == null ? null : Math.round((active ?? 0) + (resting ?? 0)),
  };
}
