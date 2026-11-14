import Papa from "papaparse";
import type { ISODate } from "@/lib/dates";

export type ParsedRow = { date: ISODate; amount: number; type: "income" | "expense"; description: string };

const DATE_KEYS = ["date", "transaction date", "posted date", "posting date", "value date", "trans date"];
const DESC_KEYS = ["description", "details", "narrative", "merchant", "payee", "memo", "transaction", "particulars"];
const AMOUNT_KEYS = ["amount", "transaction amount", "value"];
const DEBIT_KEYS = ["debit", "withdrawal", "withdrawals", "money out", "paid out", "out"];
const CREDIT_KEYS = ["credit", "deposit", "deposits", "money in", "paid in", "in"];

function find(headers: string[], keys: string[]): string | undefined {
  const lower = headers.map((h) => h.trim().toLowerCase());
  for (const k of keys) {
    const i = lower.indexOf(k);
    if (i >= 0) return headers[i];
  }
  for (const k of keys) {
    const i = lower.findIndex((h) => h.includes(k));
    if (i >= 0) return headers[i];
  }
}

export function parseAmount(raw: unknown): number | null {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s) return null;
  const negative = /^\(.*\)$/.test(s) || /-/.test(s) || /\bDR\b/i.test(s);
  s = s.replace(/[^0-9.,]/g, "");
  // "1.234,56" → European format
  if (/,\d{2}$/.test(s) && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const v = Number(s);
  if (!Number.isFinite(v)) return null;
  return negative ? -v : v;
}

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

/** Parses common statement date formats. Ambiguous numeric dates are read as day-first unless `monthFirst`. */
export function parseDate(raw: string, monthFirst = false): ISODate | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    let a = +m[1], b = +m[2];
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    if (monthFirst || b > 12) [a, b] = [b, a];
    return iso(y, b, a);
  }
  m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-,]*(\d{2,4})/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return iso(y, MONTHS[m[2].toLowerCase()], +m[1]);
  }
  m = s.match(/^([A-Za-z]{3})[A-Za-z]*\s+(\d{1,2}),?\s+(\d{4})/);
  if (m && MONTHS[m[1].toLowerCase()]) return iso(+m[3], MONTHS[m[1].toLowerCase()], +m[2]);
  return null;
}

function iso(y: number, m: number, d: number): ISODate | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * Parse a bank/credit-card CSV export. Supports a single signed "Amount" column
 * or separate Debit/Credit columns. `amountSign` lets the user flip the sign
 * convention for credit-card exports where purchases are positive.
 */
export function parseStatementCsv(text: string, opts: { monthFirst?: boolean; positiveIsExpense?: boolean } = {}): ParsedRow[] {
  const res = Papa.parse<Record<string, string>>(text.trim(), { header: true, skipEmptyLines: true });
  const headers = res.meta.fields ?? [];
  const dateK = find(headers, DATE_KEYS);
  const descK = find(headers, DESC_KEYS);
  const amtK = find(headers, AMOUNT_KEYS);
  const debK = find(headers, DEBIT_KEYS);
  const credK = find(headers, CREDIT_KEYS);
  if (!dateK || (!amtK && !debK && !credK)) {
    throw new Error(`Could not find date/amount columns. Headers found: ${headers.join(", ")}`);
  }
  const rows: ParsedRow[] = [];
  for (const r of res.data) {
    const date = parseDate(r[dateK] ?? "", opts.monthFirst);
    if (!date) continue;
    let signed: number | null = null;
    if (debK || credK) {
      const d = parseAmount(debK ? r[debK] : null);
      const c = parseAmount(credK ? r[credK] : null);
      if (d) signed = -Math.abs(d);
      else if (c) signed = Math.abs(c);
    }
    if (signed == null && amtK) {
      signed = parseAmount(r[amtK]);
      if (signed != null && opts.positiveIsExpense) signed = -signed;
    }
    if (signed == null || signed === 0) continue;
    rows.push({
      date,
      amount: Math.abs(signed),
      type: signed < 0 ? "expense" : "income",
      description: (descK ? r[descK] : "")?.trim() || "(no description)",
    });
  }
  return rows;
}
