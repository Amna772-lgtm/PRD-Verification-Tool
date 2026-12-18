"use client";

import { useState } from "react";
import {
  AGENT_INFO,
  SECTION_LABELS,
  SEVERITIES,
  SPECIALISTS,
  type Finding,
  type Report,
  type Severity,
  type Specialist,
} from "@/lib/schemas";
import { Empty, Quote } from "./panels";

const BADGE: Record<Severity, string> = {
  Critical: "border-critical bg-critical text-bg",
  High: "border-high text-high",
  Medium: "border-medium text-medium",
  Low: "border-low text-low",
};

function FindingItem({ finding: f }: { finding: Finding }) {
  return (
    <article className="grid gap-x-6 gap-y-2 border-b border-line py-6 first:pt-0 md:grid-cols-[92px_minmax(0,1fr)]">
      <p>
        <span className={`inline-block rounded border px-2 py-0.5 text-sm font-semibold ${BADGE[f.severity]}`}>
          {f.severity}
        </span>
      </p>
      <div className="max-w-[78ch]">
        <h3 className="text-lg leading-snug font-semibold">{f.title}</h3>
        <p className="text-[15px] text-muted">
          {SECTION_LABELS[f.section]}. Found by{" "}
          {[f.agent, ...f.alsoFoundBy].map((a) => AGENT_INFO[a].name).join(", ")}.
        </p>
        <div className="mt-3 space-y-3">
          <Quote reference={f.reference} quote={f.quote} line={f.line} />
          {f.second && <Quote label="Conflicts with" {...f.second} />}
          <p>{f.explanation}</p>
          <p className="whitespace-pre-line">
            <strong className="font-semibold">{f.rewrite ? "Rewrite as: " : "Fix: "}</strong>
            {f.fix}
          </p>
        </div>
      </div>
    </article>
  );
}

export function FindingsPanel({ report }: { report: Report }) {
  const [severity, setSeverity] = useState<Severity | "">("");
  const [agent, setAgent] = useState<Specialist | "">("");
  const shown = report.findings.filter(
    (f) => (!severity || f.severity === severity) && (!agent || f.agent === agent || f.alsoFoundBy.includes(agent)),
  );
  const select = "mt-1 block min-h-11 rounded-md border border-field bg-bg px-3 text-base text-ink";

  return (
    <>
      <div className="mb-7 flex flex-wrap items-end gap-x-5 gap-y-3">
        <label className="text-[15px] font-medium print:hidden">
          Severity
          <select id="filter-severity" className={select} value={severity} onChange={(e) => setSeverity(e.target.value as Severity)}>
            <option value="">All severities</option>
            {SEVERITIES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="text-[15px] font-medium print:hidden">
          Agent
          <select id="filter-agent" className={select} value={agent} onChange={(e) => setAgent(e.target.value as Specialist)}>
            <option value="">All agents</option>
            {SPECIALISTS.map((a) => (
              <option key={a} value={a}>
                {AGENT_INFO[a].name}
              </option>
            ))}
          </select>
        </label>
        <p role="status" className="pb-2.5 text-muted">
          Showing {shown.length} of {report.findings.length}
        </p>
      </div>

      {shown.map((f) => (
        <FindingItem key={f.id} finding={f} />
      ))}
      {!shown.length && (
        <Empty>{report.findings.length ? "No findings match these filters." : "The agents found no problems."}</Empty>
      )}

      {report.rejected.length > 0 && (
        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">
            {report.rejected.length} {report.rejected.length === 1 ? "finding" : "findings"} removed by the checks
          </summary>
          <ul className="mt-1 max-w-[78ch] list-disc space-y-2 pl-5">
            {report.rejected.map((r, i) => (
              <li key={i}>
                {r.title} ({AGENT_INFO[r.agent].name}). <span className="text-muted">{r.reason}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
