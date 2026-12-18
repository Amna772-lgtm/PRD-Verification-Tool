"use client";

import { useRef, useState } from "react";
import { countWords, MAX_FILE_BYTES } from "@/lib/limits";

const ACCEPT = ".pdf,.docx,.txt,.md";

export function PrdInput(props: {
  text: string;
  onText: (text: string) => void;
  onError: (message: string) => void;
  samples: { flawed: string; strong: string };
  running: boolean;
  onAnalyze: () => void;
  onCancel: () => void;
  /** Present when an earlier report can be opened again. */
  lastReport: { changed: boolean; onView: () => void } | null;
}) {
  const { text, onText, onError, samples, running, onAnalyze, onCancel, lastReport } = props;
  const [mode, setMode] = useState<"paste" | "upload">("paste");
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const busy = running || reading;
  const words = countWords(text);

  async function upload(file: File | undefined) {
    if (!file || busy) return;
    if (file.size > MAX_FILE_BYTES) {
      return onError("This file is larger than 4 MB. Upload a smaller file or paste the text.");
    }
    setReading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/extract", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) return onError(body.error);
      onText(body.text);
      setFileName(file.name);
      setMode("paste");
    } catch {
      onError("The file could not be uploaded. Try again, or paste the text.");
    } finally {
      setReading(false);
    }
  }

  function replace(value: string) {
    onText(value);
    setFileName(null);
    setMode("paste");
  }

  return (
    <section aria-labelledby="input-title">
      <h1 id="input-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
        Is this PRD ready to build?
      </h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Paste or upload a Product Requirements Document. You get a verdict, section scores and a prioritized
        list of fixes.
      </p>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div role="group" aria-label="Input method" className="flex">
          {(["paste", "upload"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              disabled={busy}
              onClick={() => setMode(m)}
              className={`min-h-11 border-b-[3px] px-4 font-medium ${
                mode === m ? "border-action text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {m === "paste" ? "Paste text" : "Upload file"}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-5">
          {(["flawed", "strong"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              disabled={busy}
              onClick={() => replace(samples[kind])}
              className="min-h-11 font-medium text-action underline underline-offset-4 disabled:opacity-55"
            >
              Load {kind} sample
            </button>
          ))}
        </div>
      </div>

      {mode === "paste" ? (
        <div className="flex h-[clamp(320px,56vh,620px)] overflow-hidden rounded-md border border-field bg-bg focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-action">
          <div
            ref={gutter}
            aria-hidden="true"
            className="w-12 flex-none overflow-hidden bg-panel py-3 pr-2 text-right font-mono text-sm leading-6 text-muted select-none"
          >
            {Array.from({ length: Math.max(1, text.split("\n").length) }, (_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
            <div className="h-10" />
          </div>
          <textarea
            id="prd-text"
            aria-label="PRD text"
            value={text}
            readOnly={busy}
            spellCheck={false}
            wrap="off"
            placeholder="Paste your PRD here"
            onChange={(e) => onText(e.target.value)}
            onScroll={(e) => {
              if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
            }}
            className="min-w-0 flex-1 resize-none overflow-auto bg-transparent px-3 py-3 font-mono text-base leading-6 outline-none placeholder:text-muted sm:text-sm sm:leading-6"
          />
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            upload(e.dataTransfer.files[0]);
          }}
          className={`flex h-[clamp(320px,56vh,620px)] flex-col items-center justify-center gap-4 rounded-md border-2 border-dashed p-6 text-center ${
            dragging ? "border-action bg-panel" : "border-field"
          }`}
        >
          <p className="text-lg font-medium">{reading ? "Reading the file" : "Drop your PRD here"}</p>
          <button type="button" className="btn" disabled={busy} onClick={() => picker.current?.click()}>
            Choose a file
          </button>
          <p className="text-muted">PDF, DOCX, TXT or MD, up to 4 MB</p>
          <input
            ref={picker}
            type="file"
            accept={ACCEPT}
            aria-label="PRD file"
            className="hidden"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        {running ? (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-primary px-6" disabled={busy} onClick={onAnalyze}>
              Assess this PRD
            </button>
            {lastReport && (
              <button type="button" className="btn" disabled={busy} onClick={lastReport.onView}>
                View last report
              </button>
            )}
          </>
        )}
        <p className="text-muted">
          {words.toLocaleString("en-US")} {words === 1 ? "word" : "words"}
          {fileName && `, from ${fileName}`}
        </p>
      </div>
      {lastReport?.changed && !running && (
        <p className="mt-3 font-medium text-medium">
          The PRD has changed since this report. Assess it again to update the report.
        </p>
      )}
      <p className="mt-4 max-w-[68ch] text-[15px] text-muted">
        Do not submit confidential documents. The text is sent to the free Gemini API, and Google may use it to
        improve its products.
      </p>
    </section>
  );
}
