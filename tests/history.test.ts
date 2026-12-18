import { describe, expect, it } from "vitest";
import {
  clearHistory,
  deleteEntry,
  HISTORY_KEY,
  HISTORY_LIMIT,
  loadHistory,
  newEntry,
  saveEntry,
  titleOf,
  type KeyValueStore,
} from "@/lib/history";
import type { Report } from "@/lib/schemas";

/** In-memory storage that throws like a full browser storage past `limit` characters. */
function memoryStore(limit = Infinity) {
  const data = new Map<string, string>();
  const store: KeyValueStore = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > limit) throw new DOMException("full", "QuotaExceededError");
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
  return { store, data };
}

const report = { verdict: null, overallScore: null } as unknown as Report;
const entry = (text: string) => newEntry(text, report);

describe("history", () => {
  it("names an entry after the first heading, or else the first line", () => {
    expect(titleOf("Intro line\n\n# **CampusConnect** PRD\n## Goals")).toBe("CampusConnect PRD");
    expect(titleOf("\n  Plain first line  \nmore")).toBe("Plain first line");
    expect(titleOf("   ")).toBe("Untitled PRD");
    expect(titleOf(`# ${"x".repeat(100)}`)).toHaveLength(80);
  });

  it("keeps the newest first and at most 20", () => {
    const { store } = memoryStore();
    for (let i = 1; i <= HISTORY_LIMIT + 3; i++) saveEntry(store, entry(`# PRD ${i}`));
    const list = loadHistory(store);
    expect(list).toHaveLength(HISTORY_LIMIT);
    expect(list[0].title).toBe("PRD 23");
    expect(list.at(-1)!.title).toBe("PRD 4");
  });

  it("replaces an entry with the same id in place", () => {
    const { store } = memoryStore();
    const first = entry("# A");
    saveEntry(store, first);
    saveEntry(store, entry("# B"));
    saveEntry(store, { ...first, text: "# A, retried" });
    expect(loadHistory(store).map((e) => e.text)).toEqual(["# B", "# A, retried"]);
  });

  it("drops the oldest entries when storage is full, and fails when one entry does not fit", () => {
    const one = JSON.stringify([entry("# PRD 1")]).length;
    const { store } = memoryStore(one * 2 + 10); // room for about two entries
    for (let i = 1; i <= 4; i++) expect(saveEntry(store, entry(`# PRD ${i}`))).not.toBeNull();
    expect(loadHistory(store).map((e) => e.title)).toEqual(["PRD 4", "PRD 3"]);

    expect(saveEntry(memoryStore(10).store, entry("# Too big"))).toBeNull();
  });

  it("deletes one entry or clears all", () => {
    const { store } = memoryStore();
    const keep = entry("# Keep");
    const drop = entry("# Drop");
    saveEntry(store, keep);
    saveEntry(store, drop);
    expect(deleteEntry(store, drop.id).map((e) => e.id)).toEqual([keep.id]);
    clearHistory(store);
    expect(loadHistory(store)).toEqual([]);
  });

  it("reads missing or damaged data as an empty list", () => {
    const { store, data } = memoryStore();
    expect(loadHistory(store)).toEqual([]);
    data.set(HISTORY_KEY, "{not json");
    expect(loadHistory(store)).toEqual([]);
    data.set(HISTORY_KEY, JSON.stringify([{ id: 1 }, entry("# Good")]));
    expect(loadHistory(store).map((e) => e.title)).toEqual(["Good"]);
  });
});
