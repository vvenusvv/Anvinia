// Imports daily totals from an Apple Health export into Anvinia's Health page.
//   npm run health:import -- ~/Downloads/apple_health_export/export.xml --dry-run
// Reads the file line by line (multi-GB is fine), takes each day's steps, exercise minutes and
// active + resting kcal from one device (whichever recorded more steps: Watch or iPhone), plus the
// day's latest weight, body fat and BMI, and sends them to /api/ingest/health 400 days at a time.
// Needs APP_URL and INGEST_TOKEN (from the environment, or .env.local / .env in this folder).
import { createReadStream, existsSync, statSync } from "node:fs";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { HealthExportTotals, batches, isWantedLine, parseAttrs, type HealthImportDay } from "../lib/modules/health/apple-export";

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    "dry-run": { type: "boolean", default: false },
    from: { type: "string" },
    to: { type: "string" },
    "no-body": { type: "boolean", default: false },
    url: { type: "string" },
    help: { type: "boolean", short: "h", default: false },
  },
});

const usage = `Usage: npm run health:import -- <export.xml> [--dry-run] [--from yyyy-mm-dd] [--to yyyy-mm-dd] [--no-body] [--url https://…]
  --dry-run   print the days and send nothing
  --from/--to only these days (inclusive)
  --no-body   leave weight, body fat and BMI out
  --url       app address (default: APP_URL)`;

const file = positionals[0];
if (opt.help || !file) { console.log(usage); process.exit(file ? 0 : 1); }
if (!existsSync(file)) { console.error(`Not found: ${file}`); process.exit(1); }
for (const d of [opt.from, opt.to]) if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) { console.error(`Dates must look like 2025-01-31, got ${d}`); process.exit(1); }
for (const env of [".env.local", ".env"]) if (existsSync(env)) process.loadEnvFile(env);

const appUrl = (opt.url || process.env.APP_URL || "").replace(/\/+$/, "");
const token = process.env.INGEST_TOKEN?.trim();
if (!opt["dry-run"] && (!appUrl || !token)) {
  console.error("Set APP_URL and INGEST_TOKEN (or use --url), or add --dry-run to only look.");
  process.exit(1);
}

// ---- read ----
const size = statSync(file).size;
const totals = new HealthExportTotals();
const stream = createReadStream(file, { encoding: "utf8", highWaterMark: 1 << 20 });
let lastShown = 0;
const started = Date.now();
for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
  if (isWantedLine(line)) totals.add(parseAttrs(line));
  if (stream.bytesRead - lastShown > 200 << 20) {
    lastShown = stream.bytesRead;
    process.stderr.write(`\rReading… ${Math.round((100 * stream.bytesRead) / size)}%`);
  }
}
process.stderr.write(`\rRead ${(size / 1e9).toFixed(2)} GB in ${Math.round((Date.now() - started) / 1000)} s, ${totals.records.toLocaleString()} records used.\n`);
if (totals.skippedSources.size) {
  const list = [...totals.skippedSources].sort((a, b) => b[1] - a[1]).map(([n, c]) => `${n} (${c.toLocaleString()})`).join(", ");
  console.error(`Activity from other apps left out: ${list}`);
}

const days = totals.days({ from: opt.from, to: opt.to, body: !opt["no-body"] });
if (!days.length) { console.error("No days found in that range."); process.exit(0); }
const watchDays = days.filter((d) => d.source === "watch").length;
console.error(`${days.length} days, ${days[0].date} to ${days.at(-1)!.date}: ${watchDays} from the Watch, ${days.filter((d) => d.source === "iphone").length} from the iPhone.`);

// ---- dry run ----
const cell = (v: number | null) => (v == null ? "" : String(v));
if (opt["dry-run"]) {
  console.log(["date", "source", "steps", "exerciseMin", "totalKcal", "weightKg", "bodyFatPct", "bmi"].join("\t"));
  for (const d of days) console.log([d.date, d.source ?? "", cell(d.steps), cell(d.exerciseMin), cell(d.activeKcal), cell(d.weightKg), cell(d.bodyFatPct), cell(d.bmi)].join("\t"));
  console.error("Dry run: nothing was sent.");
  process.exit(0);
}

// ---- send ----
const payload = (d: HealthImportDay) => ({
  date: d.date, steps: d.steps, exerciseMin: d.exerciseMin, activeKcal: d.activeKcal,
  weightKg: d.weightKg, bodyFatPct: d.bodyFatPct, bmi: d.bmi,
});
let sent = 0;
for (const batch of batches(days)) {
  const res = await fetch(`${appUrl}/api/ingest/health`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ days: batch.map(payload) }),
  });
  if (!res.ok) {
    console.error(`\nStopped at ${batch[0].date}: the app answered ${res.status} ${(await res.text()).slice(0, 300)}`);
    console.error(`${sent} days were saved. Re-running is safe: a day sent again is overwritten.`);
    process.exit(1);
  }
  sent += batch.length;
  process.stderr.write(`\rSent ${sent} of ${days.length} days`);
}
console.error(`\nDone: ${sent} days saved to ${appUrl}.`);
