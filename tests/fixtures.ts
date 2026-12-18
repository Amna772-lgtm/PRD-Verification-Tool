import type { CallModel } from "@/lib/gemini";
import { SECTION_KEYS, type AgentOutputs, type LeadOutput, type StreamEvent } from "@/lib/schemas";

export const PRD = `# Demo PRD
## Goals
Increase **student engagement** quickly.
## Features
An AI chatbot that answers “any question”.
## Timeline
Launch in 3 weeks.`;

export const outputs: Required<AgentOutputs> = {
  completeness: {
    isPrd: true,
    notPrdReason: "",
    sections: SECTION_KEYS.map((key) => ({
      key,
      status: key === "risks" ? "missing" : "present",
      rating: key === "risks" ? 0 : 4,
      comment: "ok",
    })),
    findings: [],
  },
  consistency: {
    conflicts: [
      {
        kind: "timeline_vs_scope", title: "Timeline too short", severity: "High", section: "rollout",
        referenceA: "Timeline", quoteA: "Launch in 3 weeks.", referenceB: "Features",
        quoteB: "An AI chatbot", explanation: "e", fix: "f",
      },
    ],
  },
  ambiguity: {
    items: [
      {
        kind: "unquantified_goal", title: "No target", severity: "Medium", section: "metrics",
        reference: "Goals", quote: "Increase student engagement", explanation: "e", rewrite: "r",
      },
      {
        kind: "vague_claim", title: "Invented quote", severity: "Low", section: "scope",
        reference: "Features", quote: "this is not in the PRD", explanation: "e", rewrite: "r",
      },
    ],
  },
  value: {
    dimensions: (["problemClarity", "marketFit", "businessValue", "customerAlignment"] as const).map(
      (key) => ({ key, rating: 2, comment: "c" }),
    ),
    features: [
      {
        name: "AI chatbot", reference: "Features", quote: "An AI chatbot", painPoint: "None stated",
        objective: "None stated", alignment: "none", recommendation: "cut", rationale: "r",
      },
    ],
    findings: [
      {
        kind: "feature_creep", title: "Chatbot is creep", severity: "Medium", section: "scope",
        reference: "Features", quote: "", explanation: "e", fix: "f",
      },
    ],
  },
};

export const lead: LeadOutput = {
  executiveSummary: "Summary",
  strengths: [],
  priorities: [],
  rejected: [],
};

/** A fake Gemini that recognises each agent by its prompt. */
export function fakeCall(overrides: Record<string, unknown> = {}) {
  const calls: string[] = [];
  const names = {
    "Completeness Agent": "completeness",
    "Consistency Agent": "consistency",
    "Ambiguity Agent": "ambiguity",
    "Value Agent": "value",
    "Lead Reviewer": "lead",
  };
  const call = (async ({ system }: { system: string }) => {
    const id = Object.entries(names).find(([n]) => system.startsWith(`You are the ${n}`))![1];
    calls.push(id);
    const data = { ...outputs, lead, ...overrides }[id];
    if (data instanceof Error) throw data;
    return { data, model: "fake" };
  }) as CallModel;
  return { call, calls };
}

export function collectEvents() {
  const events: StreamEvent[] = [];
  return {
    events,
    emit: (e: StreamEvent) => void events.push(e),
    report: () => events.flatMap((e) => (e.type === "report" ? [e.report] : []))[0],
  };
}
