import type { Report } from "./schemas";

/** One saved assessment: the report with the exact PRD text it assessed. */
export interface HistoryEntry {
  id: string;
  /** ISO time of the first run. A retry keeps it. */
  createdAt: string;
  title: string;
  text: string;
  report: Report;
}

export const HISTORY_KEY = "prd-history";
export const HISTORY_LIMIT = 20;

/** The part of Storage this module uses, so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** The PRD's first heading, or else its first non-empty line, shortened to 80 characters. */
export function titleOf(text: string): string {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const line = lines.find((l) => /^#{1,6}\s/.test(l)) ?? lines[0] ?? "Untitled PRD";
  const title = line.replace(/^#{1,6}\s+/, "").replace(/[*_`]/g, "").trim() || "Untitled PRD";
  return title.length > 80 ? `${title.slice(0, 79).trimEnd()}…` : title;
}

export function newEntry(text: string, report: Report): HistoryEntry {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    title: titleOf(text),
    text,
    report,
  };
}

const isEntry = (e: unknown): e is HistoryEntry => {
  const x = e as Partial<HistoryEntry> | null;
  return typeof x?.id === "string" && typeof x.text === "string" && typeof x.report === "object" && x.report !== null;
};

/** Newest first. Missing or damaged data reads as an empty list. */
export function loadHistory(store: KeyValueStore): HistoryEntry[] {
  try {
    const data = JSON.parse(store.getItem(HISTORY_KEY) ?? "[]");
    return Array.isArray(data) ? data.filter(isEntry) : [];
  } catch {
    return [];
  }
}

/**
 * Adds the entry at the top, or replaces the entry with the same id in place, and keeps the newest
 * 20. When storage is full, the oldest entries are dropped until it fits. Returns the saved list,
 * or null when even the entry alone does not fit.
 */
export function saveEntry(store: KeyValueStore, entry: HistoryEntry): HistoryEntry[] | null {
  const current = loadHistory(store);
  const at = current.findIndex((e) => e.id === entry.id);
  const list = at === -1 ? [entry, ...current] : current.map((e) => (e.id === entry.id ? entry : e));
  let kept = list.slice(0, HISTORY_LIMIT);

  for (;;) {
    try {
      store.setItem(HISTORY_KEY, JSON.stringify(kept));
      return kept;
    } catch {
      const oldest = kept.findLastIndex((e) => e.id !== entry.id);
      if (oldest === -1) return null;
      kept = kept.filter((_, i) => i !== oldest);
    }
  }
}

export function deleteEntry(store: KeyValueStore, id: string): HistoryEntry[] {
  const kept = loadHistory(store).filter((e) => e.id !== id);
  try {
    store.setItem(HISTORY_KEY, JSON.stringify(kept));
  } catch {
    // A shorter list always fits; if storage is blocked, there is nothing to delete.
  }
  return kept;
}

export function clearHistory(store: KeyValueStore): void {
  try {
    store.removeItem(HISTORY_KEY);
  } catch {
    // Storage is blocked, so nothing was saved.
  }
}

/** localStorage, or null where it is blocked (for example in some private windows). */
export function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
