import { AGENT_IDS, AGENT_INFO, type AgentStatus } from "@/lib/schemas";
import type { AgentStates } from "./Assessor";

const STATUS: Record<AgentStatus, { label: string; color: string }> = {
  waiting: { label: "Waiting", color: "text-muted" },
  running: { label: "Checking", color: "text-action" },
  done: { label: "Done", color: "text-good" },
  failed: { label: "Failed", color: "text-critical" },
};

function Icon({ status }: { status: AgentStatus }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`mt-0.5 size-6 flex-none ${STATUS[status].color} ${status === "running" ? "spin" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" opacity={status === "waiting" ? 0.6 : 0.3} />
      {status === "running" && <path d="M12 3a9 9 0 0 1 9 9" />}
      {status === "done" && <path d="m8 12.5 2.7 2.7L16 9.5" />}
      {status === "failed" && <path d="m9 9 6 6m0-6-6 6" />}
    </svg>
  );
}

export function AgentList({ agents, running }: { agents: AgentStates; running: boolean }) {
  const active = running || AGENT_IDS.some((id) => agents[id].status !== "waiting");
  return (
    <section aria-labelledby="agents-title">
      <h2 id="agents-title" className="text-xl font-semibold">
        {running ? "Agents at work" : "Five agents review it"}
      </h2>
      <ol aria-live="polite" className="mt-3 divide-y divide-line border-y border-line">
        {AGENT_IDS.map((id) => {
          const { status, detail } = agents[id];
          return (
            <li key={id} className="flex gap-3 py-3.5">
              {active && <Icon status={status} />}
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{AGENT_INFO[id].name}</span>
                  {active && (
                    <span className={`text-sm font-medium ${STATUS[status].color}`}>{STATUS[status].label}</span>
                  )}
                </p>
                <p className="text-[15px] text-muted">{detail ?? AGENT_INFO[id].task}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
