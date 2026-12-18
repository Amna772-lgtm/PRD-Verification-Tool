"use client";

import { useRef, useState } from "react";
import { reportToMarkdown } from "@/lib/export";
import { AGENT_INFO, SEVERITIES, type Report, type Verdict } from "@/lib/schemas";
import { MAJOR_GAPS_BELOW, READY_FROM } from "@/lib/scoring";
import { FindingsPanel } from "./FindingsPanel";
import { ConflictsPanel, RewritesPanel, SectionsPanel, ValuePanel } from "./panels";

// White text on these fields has at least 4.5:1 contrast in both themes.
const VERDICT_COLOR: Record<Verdict, string> = {
  "Ready for Engineering Handoff": "bg-[#14694a]",
  "Needs Product Refinement": "bg-[#8a4b08]",
  "Major Gaps / Re-scope Required": "bg-[#9c1427]",
};

function ScoreScale({ score }: { score: number }) {
  return (
    <div className="w-full max-w-md">
      <p className="text-7xl leading-none font-semibold tabular-nums">
        {score}
        <span className="text-2xl font-normal"> / 100</span>
      </p>
      <div aria-hidden="true" className="relative mt-5 h-3 rounded-full bg-white/25">
        <div className="h-full rounded-full bg-white" style={{ width: `${score}%` }} />
        {[MAJOR_GAPS_BELOW, READY_FROM].map((mark) => (
          <div key={mark} className="absolute -top-1 h-5 w-0.5 bg-white" style={{ left: `${mark}%` }}>
            <span className="absolute top-6 -translate-x-1/2 text-sm whitespace-nowrap">
              {mark === READY_FROM ? `${mark} ready` : `${mark} minimum`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportView({
  report,
  onEdit,
  onRetry,
}: {
  report: Report;
  onEdit: () => void;
  onRetry: () => void;
}) {
  const [tab, setTab] = useState(0);
  const tabButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const failed = report.failedAgents.map((a) => AGENT_INFO[a].name).join(", ");

  const tabs = [
    { name: "Findings", count: report.findings.length, panel: <FindingsPanel report={report} /> },
    { name: "Section scores", panel: <SectionsPanel report={report} /> },
    { name: "Rewrites", count: report.rewrites.length, panel: <RewritesPanel report={report} /> },
    { name: "Feature map", count: report.features.length, panel: <ValuePanel report={report} /> },
    { name: "Conflicts", count: report.conflicts.length, panel: <ConflictsPanel report={report} /> },
  ];

  function download() {
    const url = URL.createObjectURL(new Blob([reportToMarkdown(report)], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "prd-assessment-report.md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function moveTab(event: React.KeyboardEvent) {
    const last = tabs.length - 1;
    const next = {
      ArrowRight: tab === last ? 0 : tab + 1,
      ArrowLeft: tab === 0 ? last : tab - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setTab(next);
    tabButtons.current[next]?.focus();
  }

  return (
    <main>
      <div className={`text-white ${report.verdict ? VERDICT_COLOR[report.verdict] : "bg-[#3d4760]"}`}>
        <div className="wrap grid items-center gap-x-12 gap-y-8 pt-9 pb-12 md:grid-cols-2">
          <div>
            <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-[42px]">
              {report.verdict ?? "Partial report, no verdict yet"}
            </h1>
            {report.verdict ? (
              <ul className="mt-4 list-disc space-y-1 pl-5 text-lg">
                {report.verdictReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : (
              <>
                <p className="mt-3 text-lg">
                  Not finished: {failed}. A verdict needs every agent, so only the completed checks are shown.
                </p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="mt-4 min-h-11 rounded-md bg-white px-5 font-semibold text-[#151b2b] hover:bg-white/90 focus-visible:outline-white print:hidden"
                >
                  Retry unfinished agents
                </button>
              </>
            )}
          </div>
          {report.overallScore !== null && <ScoreScale score={report.overallScore} />}
        </div>
      </div>

      <div className="wrap py-8">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <ul aria-label="Findings by severity" className="flex flex-wrap gap-x-7 gap-y-2">
            {SEVERITIES.map((severity) => (
              <li key={severity} className={SEVERITY_TEXT[severity]}>
                <span className="text-2xl font-semibold tabular-nums">
                  {report.findings.filter((f) => f.severity === severity).length}
                </span>{" "}
                <span className="font-medium">{severity}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3 print:hidden">
            <button type="button" className="btn" onClick={onEdit}>
              Edit PRD
            </button>
            <button type="button" className="btn" onClick={() => window.print()}>
              Print or save PDF
            </button>
            <button type="button" className="btn btn-primary" onClick={download}>
              Download Markdown
            </button>
          </div>
        </div>

        {(report.executiveSummary || report.strengths.length > 0) && (
          <div className="mt-8 grid gap-x-12 gap-y-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            {report.executiveSummary && (
              <section>
                <h2 className="text-xl font-semibold">Summary</h2>
                <p className="mt-2 max-w-[68ch] text-[17px]">{report.executiveSummary}</p>
              </section>
            )}
            {report.strengths.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold">Strengths</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {report.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        <div
          role="tablist"
          aria-label="Report sections"
          onKeyDown={moveTab}
          className="mt-10 flex overflow-x-auto overflow-y-hidden border-b border-line print:hidden"
        >
          {tabs.map(({ name, count }, i) => (
            <button
              key={name}
              ref={(el) => {
                tabButtons.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${i}`}
              aria-selected={tab === i}
              aria-controls={`panel-${i}`}
              tabIndex={tab === i ? 0 : -1}
              onClick={() => setTab(i)}
              className={`min-h-12 flex-none border-b-[3px] px-4 font-medium focus-visible:-outline-offset-3 ${
                tab === i ? "border-action" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {name}
              {count !== undefined && <span className="text-muted"> {count}</span>}
            </button>
          ))}
        </div>
        {tabs.map(({ name, panel }, i) => (
          <div
            key={name}
            role="tabpanel"
            id={`panel-${i}`}
            aria-labelledby={`tab-${i}`}
            className={`pt-6 ${tab === i ? "" : "hidden print:block"}`}
          >
            <h2 className="mb-3 hidden text-xl font-semibold print:block">{name}</h2>
            {panel}
          </div>
        ))}

        {report.models.length > 0 && (
          <p className="mt-10 border-t border-line pt-4 text-[15px] text-muted">
            Assessed with {report.models.join(" and ")}. AI findings can be wrong, so review them before acting.
          </p>
        )}
      </div>
    </main>
  );
}

const SEVERITY_TEXT = {
  Critical: "text-critical",
  High: "text-high",
  Medium: "text-medium",
  Low: "text-low",
};
