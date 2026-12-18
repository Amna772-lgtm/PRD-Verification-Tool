"use client";

import { useEffect, useRef, useState } from "react";
import { checkText } from "@/lib/limits";
import {
  AGENT_IDS,
  type AgentId,
  type AgentOutputs,
  type AgentStatus,
  type Report,
  type StreamEvent,
} from "@/lib/schemas";
import { AgentList } from "./AgentList";
import { PrdInput } from "./PrdInput";
import { ReportView } from "./ReportView";
import { ThemeToggle } from "./ThemeToggle";

export type AgentStates = Record<AgentId, { status: AgentStatus; detail?: string }>;

const allWaiting = () =>
  Object.fromEntries(AGENT_IDS.map((id) => [id, { status: "waiting" }])) as AgentStates;

async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.pipeThrough(new TextDecoderStream() as never).getReader() as ReadableStreamDefaultReader<string>;
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line) yield JSON.parse(line);
  }
}

interface Assessment {
  text: string;
  report: Report;
}
interface Saved {
  text: string;
  last: Assessment | null;
  view: "input" | "report";
}

// sessionStorage keeps the work through a refresh, and clears it when the tab closes.
const STORAGE_KEY = "prd-assessment";

function loadSaved(): Saved | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    return typeof saved?.text === "string" ? saved : null;
  } catch {
    return null;
  }
}

function save(state: Saved) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage is full or blocked; the work then lasts until the page reloads.
  }
}

export function Assessor({ samples }: { samples: { flawed: string; strong: string } }) {
  const [text, setText] = useState("");
  const [running, setRunning] = useState(false);
  const [agents, setAgents] = useState<AgentStates>(allWaiting);
  /** The latest report, with the exact text it assessed. */
  const [last, setLast] = useState<Assessment | null>(null);
  const [view, setView] = useState<"input" | "report">("input");
  const [message, setMessage] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const restored = useRef(false);

  useEffect(() => () => abort.current?.abort(), []);

  // Restored after the first render, so the browser's first render matches the server's page.
  useEffect(() => {
    const saved = loadSaved();
    restored.current = true;
    if (!saved) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage exists only in the browser
    setText(saved.text);
    setLast(saved.last);
    if (saved.last && saved.view === "report") setView("report");
  }, []);

  useEffect(() => {
    if (restored.current) save({ text, last, view });
  }, [text, last, view]);

  async function analyze(source: string, previous?: AgentOutputs) {
    const problem = checkText(source);
    if (problem) return setMessage(problem);

    const controller = new AbortController();
    abort.current = controller;
    setMessage(null);
    setAgents(allWaiting());
    setRunning(true);
    window.scrollTo({ top: 0 });

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: source, previous }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        setMessage(body?.error ?? "The server could not start the analysis. Try again.");
        return;
      }
      let finished = false;
      for await (const event of readEvents(response.body)) {
        if (event.type === "agent") {
          const { agent, status, detail } = event;
          setAgents((current) => ({ ...current, [agent]: { status, detail } }));
          continue;
        }
        finished = true;
        if (event.type === "report") {
          setLast({ text: source, report: event.report });
          setView("report");
          window.scrollTo({ top: 0 });
        }
        if (event.type === "error") setMessage(event.message);
        if (event.type === "not_prd") {
          setAgents(allWaiting());
          setMessage(`This does not look like a PRD, so it was not scored. ${event.reason}`);
        }
      }
      if (!finished) setMessage("The connection closed before the report was ready. Try again.");
    } catch {
      if (controller.signal.aborted) setAgents(allWaiting());
      else setMessage("The connection to the server was lost. Check that it is running, then try again.");
    } finally {
      setRunning(false);
    }
  }

  const showReport = view === "report" && last !== null && !running;

  return (
    <>
      <header className="bg-[#14203f] text-white print:hidden">
        <div className="wrap flex min-h-16 items-center justify-between gap-4">
          <p className="text-lg font-semibold">PRD Assessment Agent</p>
          <ThemeToggle />
        </div>
      </header>

      {message && (
        <div role="alert" className="border-b border-critical bg-panel print:hidden">
          <p className="wrap py-3 font-medium text-critical">{message}</p>
        </div>
      )}

      {showReport ? (
        <ReportView
          report={last.report}
          onEdit={() => {
            setView("input");
            setMessage(null);
            setAgents(allWaiting());
            window.scrollTo({ top: 0 });
          }}
          // Retries the text that was assessed, even if the editor has changed since.
          onRetry={() => analyze(last.text, last.report.outputs)}
        />
      ) : (
        <main className="wrap grid gap-x-12 gap-y-8 py-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-12">
          <PrdInput
            text={text}
            onText={(value) => {
              setText(value);
              setMessage(null);
            }}
            onError={setMessage}
            samples={samples}
            running={running}
            onAnalyze={() => analyze(text)}
            onCancel={() => abort.current?.abort()}
            lastReport={
              last && {
                changed: last.text !== text,
                onView: () => {
                  setView("report");
                  setMessage(null);
                  window.scrollTo({ top: 0 });
                },
              }
            }
          />
          <AgentList agents={agents} running={running} />
        </main>
      )}
    </>
  );
}
