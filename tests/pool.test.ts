import { describe, expect, it } from "vitest";
import { shouldRetry } from "@/lib/db/pool";

describe("database retry rules", () => {
  it("retries a statement the pooler cancelled", () => {
    expect(shouldRetry({ code: "57014", message: "canceling statement due to statement timeout" }, "insert into x")).toBe(true);
  });
  it("retries reads after a dropped connection, never writes", () => {
    expect(shouldRetry({ message: "Connection terminated unexpectedly" }, 'select "id" from "settings"')).toBe(true);
    expect(shouldRetry({ message: "read ECONNRESET" }, "  WITH t AS (select 1) select * from t")).toBe(true);
    expect(shouldRetry({ message: "Connection terminated unexpectedly" }, 'insert into "transactions"')).toBe(false);
  });
  it("doesn't retry ordinary errors", () => {
    expect(shouldRetry({ code: "23505", message: "duplicate key" }, "select 1")).toBe(false);
    expect(shouldRetry(undefined, "select 1")).toBe(false);
  });
});
