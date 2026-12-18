import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

/** An error whose message is safe and useful to show to the user. */
export class AgentError extends Error {}

export interface CallOptions<T> {
  system: string;
  input: string;
  schema: z.ZodType<T>;
  signal?: AbortSignal;
  onWait?: (message: string) => void;
}
export type CallModel = <T>(options: CallOptions<T>) => Promise<{ data: T; model: string }>;

export type Transport = (request: {
  model: string;
  system: string;
  input: string;
  jsonSchema: unknown;
  signal?: AbortSignal;
}) => Promise<string>;

const ATTEMPTS_PER_MODEL = 3;
const MAX_WAIT_MS = 45_000;
const TIMEOUT_MS = 150_000;

function geminiTransport(apiKey: string): Transport {
  const client = new GoogleGenAI({ apiKey });
  return async ({ model, system, input, jsonSchema, signal }) => {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const result = await client.interactions.create(
      {
        model,
        system_instruction: system,
        input,
        store: false,
        response_format: { type: "text", mime_type: "application/json", schema: jsonSchema },
      },
      // Retries are handled below, so that the UI can show the wait.
      { maxRetries: 0, signal: signal ? AbortSignal.any([signal, timeout]) : timeout },
    );
    return result.output_text ?? "";
  };
}

function describe(error: unknown): { status?: number; body: string } {
  const e = (error ?? {}) as Record<string, unknown>;
  const status = [e.status, e.statusCode].find((s): s is number => typeof s === "number");
  const parts = [e.message, e.body, e.error].map((v) =>
    typeof v === "string" ? v : v ? JSON.stringify(v) : "",
  );
  return { status, body: parts.join(" ") };
}

function suggestedWait(body: string): number | null {
  const match = body.match(/retry(?:Delay\W+| in )(\d+(?:\.\d+)?)s/i);
  return match ? Math.ceil(Number(match[1]) * 1000) : null;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Wraps a transport with output validation, retries and model fallback. */
export function createCaller(config: {
  transport: Transport;
  models: string[];
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): CallModel {
  const { transport, models, sleep = defaultSleep } = config;

  return async <T>({ system, input, schema, signal, onWait }: CallOptions<T>) => {
    const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
    delete jsonSchema.$schema;
    let last = new AgentError("Gemini did not respond. Try again.");

    for (const model of models) {
      for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt++) {
        signal?.throwIfAborted();
        let wait = 0;
        try {
          const text = await transport({ model, system, input, jsonSchema, signal });
          const parsed = schema.safeParse(parseJson(text));
          if (parsed.success) return { data: parsed.data, model };
          last = new AgentError("Gemini returned an answer in the wrong format. Try again.");
        } catch (error) {
          signal?.throwIfAborted();
          const { status, body } = describe(error);

          if (status === 401 || status === 403 || /api[ _]key/i.test(body)) {
            throw new AgentError(
              "Gemini rejected the API key. Check GEMINI_API_KEY in .env.local, then restart the server.",
            );
          }
          if (status === 404) {
            last = new AgentError(`The model "${model}" is not available for this API key.`);
            break;
          }
          if (status === 429) {
            last = new AgentError(
              "The free Gemini limit is used up. Wait a minute and retry. If it still fails, the daily limit has been reached.",
            );
            if (/per[ _]?day/i.test(body)) break; // waiting will not help today
            wait = suggestedWait(body) ?? 5000 * 2 ** (attempt - 1);
            if (wait > MAX_WAIT_MS) break;
          } else if (status !== undefined && status < 500 && status !== 408) {
            console.error(`Gemini ${status}:`, body.slice(0, 1000));
            last = new AgentError(`Gemini rejected the request (error ${status}).`);
            break;
          } else {
            last = new AgentError(
              status
                ? `Gemini is overloaded or unavailable (error ${status}). Try again shortly.`
                : "Could not reach Gemini, or it took too long. Check the internet connection and retry.",
            );
            wait = 2000 * 2 ** (attempt - 1);
          }
        }
        if (wait && attempt < ATTEMPTS_PER_MODEL) {
          onWait?.(`Gemini is busy. Retrying in ${Math.ceil(wait / 1000)}s`);
          await sleep(wait, signal);
        }
      }
    }
    throw last;
  };
}

export function createGeminiCaller(): CallModel {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AgentError(
      "No Gemini API key found. Add GEMINI_API_KEY to .env.local, then restart the server.",
    );
  }
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite";
  return createCaller({
    transport: geminiTransport(apiKey),
    models: [...new Set([primary, fallback])],
  });
}
