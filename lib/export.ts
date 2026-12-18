import { AGENT_INFO, DIMENSION_LABELS, SECTION_LABELS, SEVERITIES, type Report } from "./schemas";

const cell = (text: string | number) => String(text).replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const row = (...cells: (string | number)[]) => `| ${cells.map(cell).join(" | ")} |`;
const quote = (text: string) => text.split("\n").map((l) => `> ${l}`).join("\n");
const at = (line: number | null) => (line === null ? "" : ` (line ${line})`);

export function reportToMarkdown(report: Report): string {
  const out: string[] = ["# PRD Assessment Report", ""];
  if (report.verdict) {
    out.push(`**Verdict:** ${report.verdict}`, "", `**Overall score:** ${report.overallScore}/100`, "");
    out.push(...report.verdictReasons.map((r) => `- ${r}`), "");
  } else {
    const names = report.failedAgents.map((a) => AGENT_INFO[a].name).join(", ");
    out.push(`**Partial report, no verdict.** These agents did not finish: ${names}.`, "");
  }
  if (report.executiveSummary) out.push("## Summary", "", report.executiveSummary, "");
  if (report.strengths.length) out.push("## Strengths", "", ...report.strengths.map((s) => `- ${s}`), "");

  out.push(`## Findings (${report.findings.length})`, "");
  for (const severity of SEVERITIES) {
    for (const f of report.findings.filter((x) => x.severity === severity)) {
      const agents = [f.agent, ...f.alsoFoundBy].map((a) => AGENT_INFO[a].name).join(", ");
      out.push(`### [${f.severity}] ${f.title}`, "");
      out.push(`**Where:** ${SECTION_LABELS[f.section]}, ${f.reference}${at(f.line)}`, "");
      if (f.quote) out.push(quote(f.quote), "");
      if (f.second) out.push(`**Conflicts with:** ${f.second.reference}${at(f.second.line)}`, "");
      if (f.second?.quote) out.push(quote(f.second.quote), "");
      out.push(`**Why it matters:** ${f.explanation}`, "");
      out.push(`**${f.rewrite ? "Suggested rewrite" : "Fix"}:** ${f.fix}`, "", `**Found by:** ${agents}`, "");
    }
  }

  if (report.sections.length) {
    out.push("## Section scores", "", row("Section", "Status", "Score", "Weight", "Comment"), "|---|---|---|---|---|");
    for (const s of report.sections) {
      out.push(row(SECTION_LABELS[s.key], s.status, s.score, `${s.weight}%`, s.comment));
    }
    out.push("");
  }
  if (report.dimensions.length) {
    out.push("## Validation", "", row("Dimension", "Rating", "Comment"), "|---|---|---|");
    for (const d of report.dimensions) out.push(row(DIMENSION_LABELS[d.key], `${d.rating}/4`, d.comment));
    out.push("");
  }
  if (report.features.length) {
    out.push("## Feature map", "", row("Feature", "User pain", "Business objective", "Alignment", "Action", "Reason"), "|---|---|---|---|---|---|");
    for (const f of report.features) {
      out.push(row(f.name, f.painPoint, f.objective, f.alignment, f.recommendation, f.rationale));
    }
    out.push("");
  }
  if (report.rewrites.length) {
    out.push("## Suggested rewrites", "");
    for (const f of report.rewrites) {
      out.push(`**${f.reference}${at(f.line)}**`, "", "Before:", "", quote(f.quote), "", "After:", "", quote(f.rewrite!), "");
    }
  }
  if (report.rejected.length) {
    out.push("## Findings removed by the checks", "");
    out.push(...report.rejected.map((r) => `- ${r.title} (${AGENT_INFO[r.agent].name}): ${r.reason}`), "");
  }
  return out.join("\n");
}
