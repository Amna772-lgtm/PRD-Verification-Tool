import {
  SECTION_KEYS,
  SECTION_LABELS,
  type AgentOutputs,
  type Finding,
  type SectionKey,
  type SectionScore,
  type Severity,
  type Verdict,
} from "./schemas";

export const PENALTY: Record<Severity, number> = { Critical: 25, High: 15, Medium: 7, Low: 3 };

export const WEIGHTS: Record<SectionKey, number> = {
  problem: 15,
  stories: 15,
  scope: 15,
  metrics: 15,
  personas: 8,
  outOfScope: 8,
  dependencies: 8,
  risks: 8,
  rollout: 8,
};

export const MAJOR_GAPS_BELOW = 50;
export const READY_FROM = 80;

export function scoreSections(
  ratings: NonNullable<AgentOutputs["completeness"]>["sections"],
  findings: Pick<Finding, "section" | "severity">[],
): SectionScore[] {
  return SECTION_KEYS.map((key) => {
    const rated = ratings.find((s) => s.key === key);
    const status = rated?.status ?? "missing";
    const rating = status === "missing" ? 0 : (rated?.rating ?? 0);
    const penalty = findings
      .filter((f) => f.section === key)
      .reduce((sum, f) => sum + PENALTY[f.severity], 0);
    return {
      key,
      status,
      rating,
      penalty,
      score: Math.max(0, rating * 25 - penalty),
      weight: WEIGHTS[key],
      comment: rated?.comment ?? "",
    };
  });
}

export function overallScore(sections: Pick<SectionScore, "score" | "weight">[]): number {
  const total = sections.reduce((sum, s) => sum + s.weight, 0);
  return Math.round(sections.reduce((sum, s) => sum + s.score * s.weight, 0) / total);
}

export function decideVerdict(
  score: number,
  sections: Pick<SectionScore, "key" | "status">[],
  findings: Pick<Finding, "severity">[],
): { verdict: Verdict; reasons: string[] } {
  const critical = findings.filter((f) => f.severity === "Critical").length;
  const high = findings.filter((f) => f.severity === "High").length;
  const missing = sections.filter((s) => s.status === "missing").map((s) => s.key);

  const major: string[] = [];
  if (score < MAJOR_GAPS_BELOW) major.push(`Overall score is below ${MAJOR_GAPS_BELOW}`);
  if (critical >= 2) major.push(`${critical} critical findings`);
  if (missing.includes("problem")) major.push("The problem statement is missing");
  if (major.length) return { verdict: "Major Gaps / Re-scope Required", reasons: major };

  const blockers: string[] = [];
  if (score < READY_FROM) blockers.push(`Overall score is below ${READY_FROM}`);
  if (critical) blockers.push(`${critical} critical finding`);
  if (high) blockers.push(`${high} high-severity ${high === 1 ? "finding" : "findings"}`);
  if (missing.length) {
    blockers.push(`Missing: ${missing.map((k) => SECTION_LABELS[k]).join(", ")}`);
  }
  if (blockers.length) return { verdict: "Needs Product Refinement", reasons: blockers };

  return {
    verdict: "Ready for Engineering Handoff",
    reasons: ["All core sections are present, with no critical or high-severity findings"],
  };
}
