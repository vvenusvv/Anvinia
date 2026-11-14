import { describe, expect, it } from "vitest";
import { parseAmount, parseDate, parseStatementCsv } from "@/lib/modules/finance/statement";

describe("statement CSV", () => {
  it("parses a signed amount column", () => {
    const csv = `Date,Description,Amount\n01/11/2026,TESCO STORES,-23.40\n02/11/2026,SALARY ACME,"3,200.00"\n03/11/2026,Opening balance,0`;
    expect(parseStatementCsv(csv)).toEqual([
      { date: "2026-11-01", amount: 23.4, type: "expense", description: "TESCO STORES" },
      { date: "2026-11-02", amount: 3200, type: "income", description: "SALARY ACME" },
    ]);
  });
  it("parses debit/credit columns and month-first dates", () => {
    const csv = `Transaction Date,Details,Debit,Credit\n11/03/2026,Netflix,15.99,\n11/04/2026,Refund,,5.00`;
    expect(parseStatementCsv(csv, { monthFirst: true }).map((r) => [r.date, r.type, r.amount])).toEqual([
      ["2026-11-03", "expense", 15.99], ["2026-11-04", "income", 5],
    ]);
  });
  it("flips sign for credit-card exports", () => {
    const csv = `date,description,amount\n2026-11-05,Uber,12.30`;
    expect(parseStatementCsv(csv, { positiveIsExpense: true })[0].type).toBe("expense");
  });
  it("handles odd amount/date formats", () => {
    expect(parseAmount("(1,234.50)")).toBe(-1234.5);
    expect(parseAmount("1.234,50")).toBe(1234.5);
    expect(parseAmount("£12.00 DR")).toBe(-12);
    expect(parseDate("5 Nov 2026")).toBe("2026-11-05");
    expect(parseDate("Nov 5, 2026")).toBe("2026-11-05");
    expect(parseDate("13/11/26")).toBe("2026-11-13");
  });
  it("errors helpfully when columns are missing", () => {
    expect(() => parseStatementCsv("foo,bar\n1,2")).toThrow(/Headers found: foo, bar/);
  });
});
