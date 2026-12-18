import { describe, expect, it } from "vitest";
import { AgentError } from "@/lib/gemini";
import { analyzePrd, applyLead, collectFindings } from "@/lib/orchestrator";
import type { AgentOutputs } from "@/lib/schemas";
import { collectEvents, fakeCall, lead, outputs, PRD } from "./fixtures";

async function analyse(overrides = {}, previous?: AgentOutputs) {
  const fake = fakeCall(overrides);
  const log = collectEvents();
  await analyzePrd({ prd: PRD, call: fake.call, emit: log.emit, previous });
  return { ...fake, ...log };
}

describe("findings", () => {
  it("drops invented quotes and adds missing sections the agent forgot", () => {
    const { findings, dropped, features } = collectFindings(PRD, outputs);
    expect(dropped.map((d) => d.title)).toEqual(["Invented quote"]);
    expect(findings.map((f) => f.title)).toContain("Risks is missing");
    expect(findings.find((f) => f.agent === "consistency")).toMatchObject({ line: 7, second: { line: 5 } });
    expect(features).toHaveLength(1);
  });

  it("merges, rejects and re-ranks, and keeps anything the lead forgot", () => {
    const { findings } = collectFindings(PRD, outputs); // F1 risks, F2 timeline, F3 target, F4 chatbot
    const result = applyLead(findings, {
      ...lead,
      priorities: [
        { id: "F3", severity: "Low", duplicateIds: ["F1", "F2", "F99"] },
        { id: "F2", severity: "Critical", duplicateIds: [] },
      ],
      rejected: [{ id: "F3", reason: "listed twice" }, { id: "F99", reason: "unknown" }],
    });
    expect(result.findings.map((f) => [f.id, f.severity])).toEqual([
      ["F2", "Critical"],
      ["F4", "Medium"],
      ["F3", "Low"],
    ]);
    expect(result.findings[2].alsoFoundBy).toEqual(["completeness"]);
    expect(result.rejected).toEqual([]);
  });
});

describe("full run", () => {
  it("runs all five agents, the lead last, and gives a verdict", async () => {
    const run = await analyse();
    expect(run.calls).toHaveLength(5);
    expect(run.calls.at(-1)).toBe("lead");
    expect(run.report().verdict).toBe("Needs Product Refinement");
    expect(run.report().overallScore).toBeGreaterThan(80);
  });

  it("gives a partial report without a verdict when one agent fails, then retries only that agent", async () => {
    const first = await analyse({ value: new AgentError("limit") });
    expect(first.report()).toMatchObject({ verdict: null, overallScore: null, failedAgents: ["value"] });
    const second = await analyse({}, first.report().outputs);
    expect(second.calls).toEqual(["value", "lead"]);
    expect(second.report().verdict).not.toBeNull();
  });

  it("still reports findings when the lead fails", async () => {
    const run = await analyse({ lead: new AgentError("limit") });
    expect(run.report().failedAgents).toEqual(["lead"]);
    expect(run.report().findings.length).toBeGreaterThan(0);
  });

  it("stops early when the text is not a PRD", async () => {
    const completeness = { ...outputs.completeness, isPrd: false, notPrdReason: "A recipe" };
    const run = await analyse({ completeness });
    expect(run.events.at(-1)).toEqual({ type: "not_prd", reason: "A recipe" });
    expect(run.calls).not.toContain("lead");
  });

  it("reports an error when every agent fails", async () => {
    const error = new AgentError("no network");
    const run = await analyse({ completeness: error, consistency: error, ambiguity: error, value: error });
    expect(run.events.at(-1)?.type).toBe("error");
  });
});
