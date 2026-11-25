import { describe, expect, it } from "vitest";
import { likePattern, noteTitle, parseNote, toggleLine } from "@/lib/modules/notes/text";

describe("noteTitle", () => {
  it("uses the first non-empty line, trimmed", () => expect(noteTitle("\n  Groceries \nmilk")).toBe("Groceries"));
  it("falls back", () => {
    expect(noteTitle("")).toBe("New note");
    expect(noteTitle("  \n \n")).toBe("New note");
  });
  it("cuts to 80 characters", () => expect(noteTitle("x".repeat(120))).toHaveLength(80));
});

describe("parseNote", () => {
  it("reads checkbox lines", () => {
    const l = parseNote("[ ] milk\n[x] bread\nplain");
    expect(l.map((x) => x.check)).toEqual([false, true, null]);
    expect(l.map((x) => x.text)).toEqual(["milk", "bread", "plain"]);
  });
  it("treats [X] as done", () => expect(parseNote("[X] eggs")[0].check).toBe(true));
});

describe("toggleLine", () => {
  it("toggles one line", () => {
    expect(toggleLine("[ ] milk\n[x] bread", 0)).toBe("[x] milk\n[x] bread");
    expect(toggleLine("[ ] milk\n[x] bread", 1)).toBe("[ ] milk\n[ ] bread");
  });
  it("leaves other lines alone", () => expect(toggleLine("a\nb\nc", 2)).toBe("a\nb\nc"));
  it("toggles indented and CRLF lines", () =>
    expect(toggleLine("Shop\r\n  [ ] milk\r\nend", 1)).toBe("Shop\r\n  [x] milk\r\nend"));
  it("turns [X] into [ ]", () => expect(toggleLine("[X] a", 0)).toBe("[ ] a"));
});

describe("likePattern", () => {
  it("escapes wildcards", () => {
    expect(likePattern("50%")).toBe("%50\\%%");
    expect(likePattern("a_b")).toBe("%a\\_b%");
  });
});

describe("notePreview", () => {
  it("is the second non-empty line without its marker", async () => {
    const { notePreview } = await import("@/lib/modules/notes/text");
    expect(notePreview("Title\n\n[ ] milk")).toBe("milk");
    expect(notePreview("Title")).toBe("");
  });
});
