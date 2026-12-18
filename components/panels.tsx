import { DIMENSION_LABELS, SECTION_LABELS, type AgentId, type FeatureRow, type Report } from "@/lib/schemas";
import { MAJOR_GAPS_BELOW, PENALTY, READY_FROM } from "@/lib/scoring";

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-lg text-muted">{children}</p>;
}

/** Says "nothing found" only when the agent really finished. */
function emptyText(report: Report, agent: AgentId, text: string) {
  return report.failedAgents.includes(agent) ? "This agent did not finish, so there is nothing to show yet." : text;
}

export function Quote(props: { label?: string; reference: string; quote: string; line: number | null }) {
  const { label, reference, quote, line } = props;
  return (
    <div>
      <p className="text-[15px] font-medium">
        {label && `${label}: `}
        {reference}
        {line !== null && <span className="text-muted">, line {line}</span>}
      </p>
      {quote && (
        <blockquote className="mt-1 rounded bg-panel px-3 py-2 font-mono text-sm break-words">{quote}</blockquote>
      )}
    </div>
  );
}

function Bar({ percent }: { percent: number }) {
  const color = percent < MAJOR_GAPS_BELOW ? "bg-critical" : percent < READY_FROM ? "bg-medium" : "bg-good";
  return (
    <div aria-hidden="true" className="h-2.5 rounded-full bg-line">
      <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

export function SectionsPanel({ report }: { report: Report }) {
  if (!report.sections.length) return <Empty>{emptyText(report, "completeness", "There are no section scores.")}</Empty>;
  return (
    <>
      <ul className="divide-y divide-line border-b border-line">
        {report.sections.map((s) => (
          <li key={s.key} className="grid items-center gap-x-8 gap-y-2 py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <h3 className="font-semibold">{SECTION_LABELS[s.key]}</h3>
              <p className="text-[15px] text-muted">
                <span className="capitalize">{s.status}</span>, weight {s.weight}%
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="w-10 text-right text-2xl font-semibold tabular-nums">{s.score}</span>
              <div className="flex-1">
                <Bar percent={s.score} />
              </div>
            </div>
            <div className="text-[15px]">
              <p>{s.comment}</p>
              <p className="text-muted">
                {s.rating * 25} for content, minus {s.penalty} for findings
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 max-w-[78ch] text-[15px] text-muted">
        Each section starts at its content rating (0 to 4) times 25. Every finding subtracts points: Critical{" "}
        {PENALTY.Critical}, High {PENALTY.High}, Medium {PENALTY.Medium}, Low {PENALTY.Low}. A score cannot go below 0.
      </p>
    </>
  );
}

export function RewritesPanel({ report }: { report: Report }) {
  if (!report.rewrites.length) return <Empty>{emptyText(report, "ambiguity", "No vague wording was found.")}</Empty>;
  return (
    <>
      <p className="mb-6 max-w-[78ch] text-muted">
        Values marked [confirm] are suggestions. Check them with your team before using them.
      </p>
      {report.rewrites.map((f) => (
        <article key={f.id} className="border-b border-line py-5 first-of-type:pt-0">
          <h3 className="font-semibold">
            {f.reference}
            <span className="font-normal text-muted">, line {f.line}</span>
          </h3>
          <div className="mt-2 grid gap-4 md:grid-cols-2">
            <div>
              <p className="text-[15px] font-medium text-critical">Before</p>
              <p className="mt-1 rounded bg-panel px-3 py-2 break-words">{f.quote}</p>
            </div>
            <div>
              <p className="text-[15px] font-medium text-good">After</p>
              <p className="mt-1 rounded bg-panel px-3 py-2 break-words whitespace-pre-line">{f.rewrite}</p>
            </div>
          </div>
          <p className="mt-2 max-w-[78ch] text-[15px] text-muted">{f.explanation}</p>
        </article>
      ))}
    </>
  );
}

const ALIGNMENT: Record<FeatureRow["alignment"], string> = {
  strong: "text-good",
  partial: "text-medium",
  none: "text-critical",
};

export function ValuePanel({ report }: { report: Report }) {
  if (!report.dimensions.length) return <Empty>{emptyText(report, "value", "There is no feature map.")}</Empty>;
  return (
    <>
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {report.dimensions.map((d) => (
          <section key={d.key}>
            <h3 className="font-semibold">{DIMENSION_LABELS[d.key]}</h3>
            <p className="my-1 text-2xl font-semibold tabular-nums">
              {d.rating}
              <span className="text-base font-normal text-muted"> / 4</span>
            </p>
            <Bar percent={d.rating * 25} />
            <p className="mt-2 text-[15px] text-muted">{d.comment}</p>
          </section>
        ))}
      </div>

      {report.features.length ? (
        <div className="mt-10 overflow-x-auto">
          <table className="w-full text-left align-top md:min-w-[860px]">
            <thead className="hidden border-b-2 border-ink md:table-header-group">
              <tr className="*:py-2 *:pr-5 *:font-semibold">
                <th scope="col">Feature</th>
                <th scope="col">User pain</th>
                <th scope="col">Business objective</th>
                <th scope="col">Alignment</th>
                <th scope="col">Action</th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {report.features.map((f, i) => (
                <tr key={i} className="block border-b border-line py-3 *:block *:py-0.5 *:pr-5 *:align-top md:table-row md:*:table-cell md:*:py-3">
                  <th scope="row" className="font-semibold">
                    {f.name}
                    <span className="block text-sm font-normal text-muted">Line {f.line}</span>
                  </th>
                  <td><Label>User pain</Label>{f.painPoint}</td>
                  <td><Label>Business objective</Label>{f.objective}</td>
                  <td className={`font-medium capitalize ${ALIGNMENT[f.alignment]}`}><Label>Alignment</Label>{f.alignment}</td>
                  <td className="font-medium capitalize"><Label>Action</Label>{f.recommendation}</td>
                  <td><Label>Reason</Label>{f.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No features were found in this PRD.</Empty>
      )}
    </>
  );
}

function Label({ children }: { children: string }) {
  return <span className="font-normal text-muted normal-case md:hidden">{children}: </span>;
}

export function ConflictsPanel({ report }: { report: Report }) {
  if (!report.conflicts.length) return <Empty>{emptyText(report, "consistency", "No contradictions were found.")}</Empty>;
  return report.conflicts.map((f) => (
    <article key={f.id} className="border-b border-line py-5 first:pt-0">
      <h3 className="text-lg font-semibold">{f.title}</h3>
      <div className="mt-2 grid gap-4 md:grid-cols-2">
        <Quote reference={f.reference} quote={f.quote} line={f.line} />
        <Quote label="Conflicts with" {...f.second!} />
      </div>
      <p className="mt-3 max-w-[78ch]">{f.explanation}</p>
      <p className="mt-2 max-w-[78ch]">
        <strong className="font-semibold">Fix: </strong>
        {f.fix}
      </p>
    </article>
  ));
}
