import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createCaller, type Transport } from "@/lib/gemini";

const schema = z.object({ ok: z.boolean() });
const GOOD = '{"ok":true}';
const httpError = (status: number, body = "") => Object.assign(new Error("API error"), { status, body });

function setup(...steps: (string | Error)[]) {
  const used: string[] = [];
  const sleep = vi.fn<(ms: number) => Promise<void>>(async () => {});
  const transport: Transport = async ({ model }) => {
    used.push(model);
    const step = steps.shift()!;
    if (step instanceof Error) throw step;
    return step;
  };
  const call = createCaller({ transport, models: ["main", "backup"], sleep });
  return { used, sleep, run: () => call({ system: "s", input: "i", schema }) };
}

describe("Gemini caller", () => {
  it("returns validated data", async () => {
    expect(await setup(GOOD).run()).toEqual({ data: { ok: true }, model: "main" });
  });
  it("waits as long as Gemini asks after a rate limit", async () => {
    const t = setup(httpError(429, "Please retry in 12.5s."), GOOD);
    await t.run();
    expect(t.sleep.mock.calls[0][0]).toBe(12_500);
    const d = setup(httpError(429, '{"retryDelay":"7s"}'), GOOD);
    await d.run();
    expect(d.sleep.mock.calls[0][0]).toBe(7000);
  });
  it("retries answers in the wrong format", async () => {
    const t = setup("not json", '{"ok":"yes"}', GOOD);
    expect((await t.run()).data.ok).toBe(true);
    expect(t.used).toEqual(["main", "main", "main"]);
  });
  it("switches model after three overload errors", async () => {
    const t = setup(httpError(503), httpError(503), httpError(503), GOOD);
    expect((await t.run()).model).toBe("backup");
  });
  it("switches at once on a daily limit or an unknown model", async () => {
    for (const error of [httpError(429, "GenerateRequestsPerDayPerProject"), httpError(404)]) {
      const t = setup(error, GOOD);
      expect((await t.run()).model).toBe("backup");
      expect(t.sleep).not.toHaveBeenCalled();
    }
  });
  it("does not retry a bad key", async () => {
    const t = setup(httpError(400, "API key not valid"));
    await expect(t.run()).rejects.toThrow(/rejected the API key/);
    expect(t.used).toHaveLength(1);
  });
});
