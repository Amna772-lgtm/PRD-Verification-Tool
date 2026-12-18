import { z } from "zod";

export const SECTION_KEYS = [
  "problem",
  "personas",
  "stories",
  "scope",
  "outOfScope",
  "metrics",
  "dependencies",
  "risks",
  "rollout",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_LABELS: Record<SectionKey | "general", string> = {
  problem: "Problem Statement",
  personas: "Target Personas",
  stories: "User Stories",
  scope: "Functional Scope",
  outOfScope: "Out-of-Scope",
  metrics: "Success Metrics / KPIs",
  dependencies: "Dependencies",
  risks: "Risks",
  rollout: "Rollout Plan",
  general: "General",
};

export const SEVERITIES = ["Critical", "High", "Medium", "Low"] as const;
export type Severity = (typeof SEVERITIES)[number];

const severity = z.enum(SEVERITIES);
const section = z.enum([...SECTION_KEYS, "general"]);
const rating = z.number().int().min(0).max(4);

// ---------- What each agent must return ----------

export const completenessSchema = z.object({
  isPrd: z.boolean(),
  notPrdReason: z.string(),
  sections: z
    .array(
      z.object({
        key: z.enum(SECTION_KEYS),
        status: z.enum(["present", "partial", "missing"]),
        rating,
        comment: z.string(),
      }),
    )
    .refine((list) => SECTION_KEYS.every((k) => list.some((s) => s.key === k)), {
      message: "All 9 core sections must be rated",
    }),
  findings: z.array(
    z.object({
      kind: z.enum(["missing_section", "incomplete_section", "edge_case", "user_journey"]),
      title: z.string(),
      severity,
      section,
      reference: z.string(),
      quote: z.string(),
      explanation: z.string(),
      fix: z.string(),
    }),
  ),
});

export const consistencySchema = z.object({
  conflicts: z.array(
    z.object({
      kind: z.enum([
        "timeline_vs_scope",
        "persona_vs_story",
        "kpi_vs_goal",
        "scope_vs_out_of_scope",
        "other",
      ]),
      title: z.string(),
      severity,
      section,
      referenceA: z.string(),
      quoteA: z.string(),
      referenceB: z.string(),
      quoteB: z.string(),
      explanation: z.string(),
      fix: z.string(),
    }),
  ),
});

export const ambiguitySchema = z.object({
  items: z.array(
    z.object({
      kind: z.enum(["vague_claim", "unquantified_goal", "missing_acceptance_criteria"]),
      title: z.string(),
      severity,
      section,
      reference: z.string(),
      quote: z.string(),
      explanation: z.string(),
      rewrite: z.string(),
    }),
  ),
});

export const DIMENSION_KEYS = [
  "problemClarity",
  "marketFit",
  "businessValue",
  "customerAlignment",
] as const;
export const DIMENSION_LABELS: Record<(typeof DIMENSION_KEYS)[number], string> = {
  problemClarity: "User problem clarity",
  marketFit: "Product-market fit",
  businessValue: "Business value",
  customerAlignment: "Customer alignment",
};

export const valueSchema = z.object({
  dimensions: z
    .array(z.object({ key: z.enum(DIMENSION_KEYS), rating, comment: z.string() }))
    .refine((list) => DIMENSION_KEYS.every((k) => list.some((d) => d.key === k)), {
      message: "All 4 validation dimensions must be rated",
    }),
  features: z.array(
    z.object({
      name: z.string(),
      reference: z.string(),
      quote: z.string(),
      painPoint: z.string(),
      objective: z.string(),
      alignment: z.enum(["strong", "partial", "none"]),
      recommendation: z.enum(["keep", "clarify", "defer", "cut"]),
      rationale: z.string(),
    }),
  ),
  findings: z.array(
    z.object({
      kind: z.enum([
        "feature_creep",
        "solution_first_bias",
        "low_value_feature",
        "weak_market_evidence",
        "unclear_business_value",
      ]),
      title: z.string(),
      severity,
      section,
      reference: z.string(),
      quote: z.string(),
      explanation: z.string(),
      fix: z.string(),
    }),
  ),
});

export const leadSchema = z.object({
  executiveSummary: z.string(),
  strengths: z.array(z.string()),
  priorities: z.array(z.object({ id: z.string(), severity, duplicateIds: z.array(z.string()) })),
  rejected: z.array(z.object({ id: z.string(), reason: z.string() })),
});

// ---------- Agents ----------

export const SPECIALISTS = ["completeness", "consistency", "ambiguity", "value"] as const;
export type Specialist = (typeof SPECIALISTS)[number];
export type AgentId = Specialist | "lead";
export const AGENT_IDS: AgentId[] = [...SPECIALISTS, "lead"];

export const AGENT_INFO: Record<AgentId, { name: string; task: string }> = {
  completeness: { name: "Completeness", task: "Core sections, edge cases and user journeys" },
  consistency: { name: "Consistency", task: "Contradictions between sections" },
  ambiguity: { name: "Ambiguity", task: "Vague claims, missing targets and acceptance criteria" },
  value: { name: "Value", task: "Traces each feature to a user pain and a business goal" },
  lead: { name: "Lead Reviewer", task: "Merges duplicates, rejects weak findings, sets priority" },
};

export const agentOutputsSchema = z.object({
  completeness: completenessSchema.optional(),
  consistency: consistencySchema.optional(),
  ambiguity: ambiguitySchema.optional(),
  value: valueSchema.optional(),
});
export type AgentOutputs = z.infer<typeof agentOutputsSchema>;
export type LeadOutput = z.infer<typeof leadSchema>;

// ---------- Final report ----------

export interface Finding {
  id: string;
  agent: Specialist;
  kind: string;
  title: string;
  severity: Severity;
  section: SectionKey | "general";
  reference: string;
  quote: string;
  line: number | null;
  /** The other side of a contradiction. */
  second?: { reference: string; quote: string; line: number | null };
  explanation: string;
  fix: string;
  rewrite?: string;
  alsoFoundBy: Specialist[];
}

export interface SectionScore {
  key: SectionKey;
  status: "present" | "partial" | "missing";
  rating: number;
  penalty: number;
  score: number;
  weight: number;
  comment: string;
}

export type Verdict =
  | "Ready for Engineering Handoff"
  | "Needs Product Refinement"
  | "Major Gaps / Re-scope Required";

export type FeatureRow = z.infer<typeof valueSchema>["features"][number] & { line: number | null };

export interface RejectedFinding {
  title: string;
  agent: Specialist;
  reason: string;
}

export interface Report {
  /** null when an agent failed, because a verdict would rest on missing checks. */
  verdict: Verdict | null;
  verdictReasons: string[];
  overallScore: number | null;
  executiveSummary: string;
  strengths: string[];
  sections: SectionScore[];
  findings: Finding[];
  /** Kept separately so that merging duplicates never hides a rewrite or a conflict. */
  rewrites: Finding[];
  conflicts: Finding[];
  features: FeatureRow[];
  dimensions: z.infer<typeof valueSchema>["dimensions"];
  rejected: RejectedFinding[];
  failedAgents: AgentId[];
  models: string[];
  /** Raw agent output, sent back on retry so finished agents do not run again. */
  outputs: AgentOutputs;
}

export type AgentStatus = "waiting" | "running" | "done" | "failed";

export type StreamEvent =
  | { type: "agent"; agent: AgentId; status: AgentStatus; detail?: string }
  | { type: "report"; report: Report }
  | { type: "not_prd"; reason: string }
  | { type: "error"; message: string };
