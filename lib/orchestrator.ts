import { ambiguityAgent } from "./agents/ambiguity";
import { completenessAgent } from "./agents/completeness";
import { consistencyAgent } from "./agents/consistency";
import { leadAgent } from "./agents/lead";
import { prdBlock } from "./agents/shared";
import { valueAgent } from "./agents/value";
import { AgentError, type CallModel } from "./gemini";
import { buildQuoteIndex } from "./quotes";
import {
  SECTION_LABELS,
  SEVERITIES,
  SPECIALISTS,
  type AgentId,
  type AgentOutputs,
  type FeatureRow,
  type Finding,
  type LeadOutput,
  type RejectedFinding,
  type Specialist,
  type StreamEvent,
} from "./schemas";
import { decideVerdict, overallScore, scoreSections } from "./scoring";

const AGENTS = {
  completeness: completenessAgent,
  consistency: consistencyAgent,
  ambiguity: ambiguityAgent,
  value: valueAgent,
};
const CONCURRENCY = 2;

type Draft = Omit<Finding, "id" | "line" | "alsoFoundBy">;

/** Turns each agent's own format into one list, and drops findings whose quotes are not in the PRD. */
export function collectFindings(
  prd: string,
  outputs: AgentOutputs,
): { findings: Finding[]; features: FeatureRow[]; dropped: RejectedFinding[] } {
  const index = buildQuoteIndex(prd);
  const drafts: Draft[] = [];

  if (outputs.completeness) {
    const { sections, findings } = outputs.completeness;
    drafts.push(...findings.map((f) => ({ ...f, agent: "completeness" as const })));
    // A missing section is always reported, even if the agent forgot to list it.
    for (const s of sections) {
      const reported = findings.some((f) => f.kind === "missing_section" && f.section === s.key);
      if (s.status !== "missing" || reported) continue;
      const label = SECTION_LABELS[s.key];
      drafts.push({
        agent: "completeness",
        kind: "missing_section",
        title: `${label} is missing`,
        severity: s.key === "problem" ? "Critical" : "High",
        section: s.key,
        reference: label,
        quote: "",
        explanation: s.comment,
        fix: `Add a ${label} section.`,
      });
    }
  }
  for (const c of outputs.consistency?.conflicts ?? []) {
    drafts.push({
      agent: "consistency",
      kind: c.kind,
      title: c.title,
      severity: c.severity,
      section: c.section,
      reference: c.referenceA,
      quote: c.quoteA,
      second: { reference: c.referenceB, quote: c.quoteB, line: null },
      explanation: c.explanation,
      fix: c.fix,
    });
  }
  for (const item of outputs.ambiguity?.items ?? []) {
    drafts.push({ ...item, agent: "ambiguity", fix: item.rewrite });
  }
  drafts.push(...(outputs.value?.findings ?? []).map((f) => ({ ...f, agent: "value" as const })));

  const findings: Finding[] = [];
  const dropped: RejectedFinding[] = [];
  for (const draft of drafts) {
    // For a missing section there is nothing to quote, so a stray quote is ignored.
    const quote = draft.kind === "missing_section" ? "" : draft.quote.trim();
    const line = quote ? index.find(quote) : null;
    const secondQuote = draft.second?.quote.trim() ?? "";
    const secondLine = secondQuote ? index.find(secondQuote) : null;
    const needsQuote = draft.agent === "consistency" || draft.agent === "ambiguity";

    if ((quote && line === null) || (needsQuote && !quote) || (secondQuote && secondLine === null)) {
      dropped.push({
        title: draft.title,
        agent: draft.agent,
        reason: "The quoted text was not found in the PRD.",
      });
      continue;
    }
    findings.push({
      ...draft,
      id: `F${findings.length + 1}`,
      quote,
      line,
      ...(draft.second && { second: { ...draft.second, quote: secondQuote, line: secondLine } }),
      alsoFoundBy: [],
    });
  }

  const features = (outputs.value?.features ?? [])
    .map((f) => ({ ...f, line: index.find(f.quote) }))
    .filter((f) => f.line !== null);

  return { findings, features, dropped };
}

const bySeverity = (a: Finding, b: Finding) =>
  SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity);

/** Applies the Lead Reviewer's decisions. Any finding it forgot to mention is kept. */
export function applyLead(
  findings: Finding[],
  lead: LeadOutput,
): { findings: Finding[]; rejected: RejectedFinding[]; rejectedIds: Set<string> } {
  const remaining = new Map(findings.map((f) => [f.id, f]));
  const primaryIds = new Set(lead.priorities.map((p) => p.id));
  const result: Finding[] = [];

  for (const p of lead.priorities) {
    const main = remaining.get(p.id);
    if (!main) continue;
    remaining.delete(p.id);
    const others = new Set<Specialist>();
    for (const id of p.duplicateIds) {
      const duplicate = remaining.get(id);
      if (!duplicate || primaryIds.has(id)) continue;
      remaining.delete(id);
      if (duplicate.agent !== main.agent) others.add(duplicate.agent);
    }
    result.push({ ...main, severity: p.severity, alsoFoundBy: [...others] });
  }

  const rejected: RejectedFinding[] = [];
  const rejectedIds = new Set<string>();
  for (const r of lead.rejected) {
    const finding = remaining.get(r.id);
    if (!finding) continue;
    remaining.delete(r.id);
    rejectedIds.add(r.id);
    rejected.push({ title: finding.title, agent: finding.agent, reason: r.reason });
  }

  // The sort is stable, so the lead's order is kept within each severity.
  return { findings: [...result, ...remaining.values()].sort(bySeverity), rejected, rejectedIds };
}

export async function analyzePrd(options: {
  prd: string;
  call: CallModel;
  emit: (event: StreamEvent) => void;
  previous?: AgentOutputs;
  signal?: AbortSignal;
}): Promise<void> {
  const { prd, call, emit, previous, signal } = options;
  const outputs: AgentOutputs = { ...previous };
  const models = new Set<string>();
  const failed: AgentId[] = [];
  const input = prdBlock(prd);

  async function run<T>(id: AgentId, work: () => Promise<{ data: T; model: string }>) {
    emit({ type: "agent", agent: id, status: "running" });
    try {
      const { data, model } = await work();
      models.add(model);
      emit({ type: "agent", agent: id, status: "done" });
      return data;
    } catch (error) {
      signal?.throwIfAborted();
      if (!(error instanceof AgentError)) console.error(`${id} agent failed:`, error);
      failed.push(id);
      const detail = error instanceof AgentError ? error.message : "Unexpected error. Try again.";
      emit({ type: "agent", agent: id, status: "failed", detail });
      return undefined;
    }
  }
  const onWait = (agent: AgentId) => (detail: string) =>
    emit({ type: "agent", agent, status: "running", detail });

  for (const id of SPECIALISTS) {
    if (outputs[id]) emit({ type: "agent", agent: id, status: "done" });
  }
  // Completeness is first in the queue, so a text that is not a PRD can stop the run early.
  const queue = SPECIALISTS.filter((id) => !outputs[id]);
  const worker = async () => {
    while (queue.length && outputs.completeness?.isPrd !== false) {
      const id = queue.shift()!;
      const { system, schema } = AGENTS[id];
      const data = await run(id, () =>
        call<unknown>({ system, input, schema, signal, onWait: onWait(id) }),
      );
      if (data) Object.assign(outputs, { [id]: data });
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  if (outputs.completeness?.isPrd === false) {
    emit({ type: "not_prd", reason: outputs.completeness.notPrdReason });
    return;
  }
  if (SPECIALISTS.every((id) => !outputs[id])) {
    emit({
      type: "error",
      message: "None of the agents could finish. The agent list shows the reasons.",
    });
    return;
  }

  const collected = collectFindings(prd, outputs);
  const lead = await run("lead", () =>
    call({
      system: leadAgent.system,
      schema: leadAgent.schema,
      signal,
      onWait: onWait("lead"),
      input: `${input}\n\nFINDINGS (JSON)\n${JSON.stringify(collected.findings)}`,
    }),
  );

  const final = lead
    ? applyLead(collected.findings, lead)
    : { findings: [...collected.findings].sort(bySeverity), rejected: [], rejectedIds: new Set<string>() };
  const accepted = collected.findings.filter((f) => !final.rejectedIds.has(f.id));
  const sections = outputs.completeness
    ? scoreSections(outputs.completeness.sections, final.findings)
    : [];
  const score = failed.length === 0 ? overallScore(sections) : null;
  const decision = score === null ? null : decideVerdict(score, sections, final.findings);

  emit({
    type: "report",
    report: {
      verdict: decision?.verdict ?? null,
      verdictReasons: decision?.reasons ?? [],
      overallScore: score,
      executiveSummary: lead?.executiveSummary ?? "",
      strengths: lead?.strengths ?? [],
      sections,
      findings: final.findings,
      rewrites: accepted.filter((f) => f.rewrite),
      conflicts: accepted.filter((f) => f.second),
      features: collected.features,
      dimensions: outputs.value?.dimensions ?? [],
      rejected: [...collected.dropped, ...final.rejected],
      failedAgents: failed,
      models: [...models],
      outputs,
    },
  });
}
