import { describe, expect, it } from "vitest";
import { checkText } from "@/lib/limits";
import { buildQuoteIndex } from "@/lib/quotes";
import { agentOutputsSchema, SECTION_KEYS, type Severity } from "@/lib/schemas";
import { decideVerdict, overallScore, scoreSections, WEIGHTS } from "@/lib/scoring";
import { outputs, PRD } from "./fixtures";

describe("quote check", () => {
  const index = buildQuoteIndex(PRD);
  it("finds quotes despite Markdown, smart quotes, case and line breaks", () => {
    expect(index.find("Increase student engagement")).toBe(3);
    expect(index.find('answers "any question"')).toBe(5);
    expect(index.find("## Timeline\nlaunch in 3 weeks.")).toBe(6);
  });
  it("accepts a copied line number and an ellipsis in the right order", () => {
    expect(index.find("7: Launch in 3 weeks.")).toBe(7);
    expect(index.find("An AI chatbot ... any question")).toBe(5);
    expect(index.find("any question ... An AI chatbot")).toBeNull();
  });
  it("rejects changed, empty and trivial quotes", () => {
    expect(index.find("Increase teacher engagement")).toBeNull();
    expect(index.find("")).toBeNull();
    expect(index.find("...")).toBeNull();
  });
});

describe("scoring", () => {
  const ratings = outputs.completeness.sections;
  it("has weights that add up to 100", () => {
    expect(Object.values(WEIGHTS).reduce((a, b) => a + b)).toBe(100);
  });
  it("subtracts penalties, stops at 0, and gives a missing section 0", () => {
    const many = Array.from({ length: 5 }, () => ({ section: "scope" as const, severity: "Critical" as const }));
    const scores = scoreSections(ratings, [{ section: "problem", severity: "High" }, ...many]);
    const get = (key: string) => scores.find((s) => s.key === key)!.score;
    expect([get("problem"), get("scope"), get("risks"), get("metrics")]).toEqual([85, 0, 0, 100]);
  });
  it("calculates the weighted average", () => {
    expect(overallScore(scoreSections(ratings, []))).toBe(92); // only risks (weight 8) is missing
  });
});

describe("verdict", () => {
  const present = SECTION_KEYS.map((key) => ({ key, status: "present" as const }));
  const without = (key: string) =>
    present.map((s) => (s.key === key ? { ...s, status: "missing" as const } : s));
  const list = (...s: Severity[]) => s.map((severity) => ({ severity }));
  const verdict = (...args: Parameters<typeof decideVerdict>) => decideVerdict(...args).verdict;

  it.each([
    [49, present, [], "Major Gaps / Re-scope Required"],
    [50, present, [], "Needs Product Refinement"],
    [79, present, [], "Needs Product Refinement"],
    [80, present, list("Medium", "Low"), "Ready for Engineering Handoff"],
    [95, present, list("High"), "Needs Product Refinement"],
    [95, present, list("Critical"), "Needs Product Refinement"],
    [95, present, list("Critical", "Critical"), "Major Gaps / Re-scope Required"],
    [95, without("risks"), [], "Needs Product Refinement"],
    [95, without("problem"), [], "Major Gaps / Re-scope Required"],
  ])("score %i gives the right verdict (case %#)", (score, sections, findings, expected) => {
    expect(verdict(score, sections, findings)).toBe(expected);
  });
});

describe("input and output checks", () => {
  it("rejects empty, short and very long text", () => {
    expect(checkText("  ")).toMatch(/Paste or upload/);
    expect(checkText("too short")).toMatch(/2 words/);
    expect(checkText("word ".repeat(50))).toBeNull();
    expect(checkText("word ".repeat(30_000))).toMatch(/limit/);
  });
  it("requires all nine sections to be rated", () => {
    expect(agentOutputsSchema.safeParse(outputs).success).toBe(true);
    const completeness = { ...outputs.completeness, sections: outputs.completeness.sections.slice(1) };
    expect(agentOutputsSchema.safeParse({ completeness }).success).toBe(false);
  });
});
