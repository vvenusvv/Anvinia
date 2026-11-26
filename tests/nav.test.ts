import { describe, expect, it } from "vitest";
import { MODULES, MORE_HREFS, isMoreActive, mobileTabs } from "@/components/modules";

describe("navigation", () => {
  it("phone tab bar", () =>
    expect(mobileTabs().map((t) => t.label)).toEqual(["Front page", "Projects", "Notes", "Finance", "Habits", "More"]));
  it("desktop rail", () =>
    expect(MODULES.map((m) => m.label)).toEqual(["Front page", "Projects", "Notes", "Achievements", "Finance", "Habits", "Health", "Insights", "Knowledge", "Settings"]));
  it("More lists the modules without a tab", () =>
    expect(MORE_HREFS).toEqual(["/goals", "/health", "/insights", "/knowledge", "/settings"]));
  it("More is active on its own page and the modules it lists", () => {
    expect(isMoreActive("/more")).toBe(true);
    expect(isMoreActive("/goals")).toBe(true);
    expect(isMoreActive("/settings/x")).toBe(true);
    expect(isMoreActive("/notes/3")).toBe(false);
    expect(isMoreActive("/")).toBe(false);
  });
});
