"use client";

import { useState } from "react";
import { HISTORY_LIMIT, type HistoryEntry } from "@/lib/history";
import { NO_VERDICT_COLOR, VERDICT_COLOR } from "./verdict";

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function HistoryView(props: {
  entries: HistoryEntry[];
  openId: string | null;
  onOpen: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onNew: () => void;
}) {
  const { entries, openId, onOpen, onDelete, onClear, onNew } = props;
  // Deleting takes a second click on the same button instead of a browser dialog.
  const [confirming, setConfirming] = useState<string | null>(null);

  return (
    <main className="wrap py-8 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Saved reports</h1>
          <p className="mt-2 max-w-[62ch] text-muted">
            The last {HISTORY_LIMIT} reports are kept in this browser only. They are not on the server, and other
            browsers or devices cannot see them.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          New assessment
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="mt-10 border-y border-line py-10 text-lg text-muted">
          No saved reports yet. Assessed PRDs appear here.
        </p>
      ) : (
        <>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {entries.map((e) => {
              const { verdict, overallScore } = e.report;
              const deleting = confirming === e.id;
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
                  <div className="min-w-0 flex-[1_1_240px]">
                    <h2 className="font-semibold break-words">
                      {e.title}
                      {e.id === openId && <span className="font-normal text-muted"> (open)</span>}
                    </h2>
                    <p className="text-[15px] text-muted">{when(e.createdAt)}</p>
                  </div>
                  <p className="flex flex-[1_1_240px] items-center gap-3">
                    <span
                      className={`rounded px-2 py-0.5 text-sm font-semibold text-white ${
                        verdict ? VERDICT_COLOR[verdict] : NO_VERDICT_COLOR
                      }`}
                    >
                      {verdict ?? "Partial report"}
                    </span>
                    {overallScore !== null && (
                      <span className="text-lg font-semibold tabular-nums">
                        {overallScore}
                        <span className="text-sm font-normal text-muted"> / 100</span>
                      </span>
                    )}
                  </p>
                  <div className="flex gap-3">
                    <button type="button" className="btn" onClick={() => onOpen(e)}>
                      Open
                    </button>
                    <button
                      type="button"
                      className={`btn ${deleting ? "border-critical text-critical" : ""}`}
                      onBlur={() => setConfirming(null)}
                      onClick={() => {
                        if (!deleting) return setConfirming(e.id);
                        setConfirming(null);
                        onDelete(e.id);
                      }}
                    >
                      {deleting ? "Confirm delete" : "Delete"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            className={`btn mt-6 ${confirming === "all" ? "border-critical text-critical" : ""}`}
            onBlur={() => setConfirming(null)}
            onClick={() => {
              if (confirming !== "all") return setConfirming("all");
              setConfirming(null);
              onClear();
            }}
          >
            {confirming === "all" ? `Confirm: delete all ${entries.length}` : "Clear all"}
          </button>
        </>
      )}
    </main>
  );
}
