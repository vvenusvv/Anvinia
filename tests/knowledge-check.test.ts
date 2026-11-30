import { describe, expect, it } from "vitest";
import {
  applySearchRules,
  applySourceRules,
  cardsFromCheck,
  normaliseForMatch,
  quoteInSource,
  type CheckResult,
  type Claim,
} from "@/lib/modules/knowledge/check-logic";
import { CHECK_SOURCE_SYSTEM, CHECK_STRUCTURE_SYSTEM } from "@/lib/modules/knowledge/prompts";

const card = (n: string) => ({ front: `f${n}`, back: `b${n}` });
const claim = (over: Partial<Claim>): Claim => ({
  text: "t",
  verdict: "correct",
  explanation: "e",
  ...over,
});

describe("quote matching", () => {
  it("quote match ignores quotes and spacing", () => {
    expect(quoteInSource("It’s  the  BEST part of the day", "so it's the best part of the day")).toBe(true);
  });
  it("normalises dashes, nbsp and case", () => {
    expect(normaliseForMatch("  A – B —\nC “x” ")).toBe('a - b - c "x"');
  });
  it("rejects empty quotes and absent quotes", () => {
    expect(quoteInSource("   ", "anything")).toBe(false);
    expect(quoteInSource("nope", "something else")).toBe(false);
  });
  it("needs at least 4 words and 20 characters", () => {
    const src = "the cat sat on the mat and then the dog barked loudly at everyone";
    expect(quoteInSource("the", src)).toBe(false);
    expect(quoteInSource("the cat sat", src)).toBe(false); // 3 words
    expect(quoteInSource("the cat sat on", src)).toBe(false); // 4 words, 14 characters
    expect(quoteInSource("the dog barked loudly", src)).toBe(true); // 4 words, 21 characters
    expect(quoteInSource("barked loudly at everyone", src)).toBe(true);
  });
});

describe("applySourceRules", () => {
  it("absent quote downgrades", () => {
    const input: CheckResult = {
      claims: [claim({ verdict: "wrong", quote: "made up line" })],
      missed: ["m"].map((point) => ({ point })),
    };
    const out = applySourceRules(input, "the real transcript");
    expect(out.claims[0].verdict).toBe("unsupported");
    expect(out.claims[0].quote).toBeUndefined();
    expect(out.missed).toEqual(input.missed);
    expect(input.claims[0].verdict).toBe("wrong");
  });
  it("keeps a valid quote and does not invent links", () => {
    const out = applySourceRules(
      { claims: [claim({ quote: "Real  Transcript of the talk" })], missed: [] },
      "the real transcript of the talk",
    );
    expect(out.claims[0].verdict).toBe("correct");
    expect(out.claims[0].quote).toBe("Real  Transcript of the talk");
    expect("links" in out.claims[0]).toBe(false);
  });
  it("downgrades correct with no quote; leaves other verdicts", () => {
    const out = applySourceRules(
      { claims: [claim({}), claim({ verdict: "unverified" })], missed: [] },
      "x",
    );
    expect(out.claims.map((c) => c.verdict)).toEqual(["unsupported", "unverified"]);
  });
});

describe("applySearchRules", () => {
  it("search rules drop ungrounded links", () => {
    const out = applySearchRules(
      { claims: [claim({ links: [{ title: "a", url: "https://x" }] })], missed: [] },
      new Set(["https://y"]),
    );
    expect(out.claims[0].verdict).toBe("unverified");
    expect(out.claims[0].links).toEqual([]);
  });
  it("keeps grounded links", () => {
    const out = applySearchRules(
      {
        claims: [
          claim({
            links: [
              { title: "a", url: "https://x" },
              { title: "b", url: "https://z" },
            ],
          }),
        ],
        missed: [],
      },
      new Set(["https://x"]),
    );
    expect(out.claims[0].verdict).toBe("correct");
    expect(out.claims[0].links).toEqual([{ title: "a", url: "https://x" }]);
  });
  it("an unsupported verdict becomes unverified (search has no source)", () => {
    const out = applySearchRules(
      { claims: [claim({ verdict: "unsupported", links: [{ title: "a", url: "https://x" }] })], missed: [] },
      new Set(["https://x"]),
    );
    expect(out.claims[0].verdict).toBe("unverified");
  });
  it("search mode has no missed list", () => {
    const out = applySearchRules({ claims: [], missed: [{ point: "p" }] }, new Set());
    expect(out.missed).toEqual([]);
  });
});

describe("cardsFromCheck", () => {
  it("orders wrong and missed first and caps correct at 8", () => {
    const claims: Claim[] = [
      ...Array.from({ length: 10 }, (_, i) => claim({ text: `c${i}`, card: card(`c${i}`) })),
      claim({ verdict: "wrong", card: card("w1") }),
      claim({ verdict: "wrong" }),
      claim({ verdict: "unsupported", card: card("u") }),
      claim({ verdict: "unverified", card: card("v") }),
      claim({ verdict: "wrong", card: card("w2") }),
    ];
    const out = cardsFromCheck({
      claims,
      missed: [{ point: "a", card: card("m1") }, { point: "b" }],
    });
    expect(out.slice(0, 3).map((c) => c.front)).toEqual(["fw1", "fw2", "fm1"]);
    expect(out.slice(0, 3).every((c) => c.priority === 0)).toBe(true);
    const rest = out.slice(3);
    expect(rest).toHaveLength(8);
    expect(rest.every((c) => c.priority === 1)).toBe(true);
    expect(rest[0].front).toBe("fc0");
  });
  it("respects a custom cap", () => {
    const out = cardsFromCheck(
      { claims: [claim({ card: card("1") }), claim({ card: card("2") })], missed: [] },
      1,
    );
    expect(out).toHaveLength(1);
  });
});

describe("check prompts", () => {
  it("ask for a card on correct claims too (correct cards feed the review deck)", () => {
    for (const p of [CHECK_SOURCE_SYSTEM, CHECK_STRUCTURE_SYSTEM]) expect(p).toMatch(/card[^.]*for every claim judged correct or wrong/i);
    expect(CHECK_SOURCE_SYSTEM).toMatch(/missed[^.]*each with a card/i);
  });
});
