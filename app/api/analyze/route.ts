import { z } from "zod";
import { AgentError, createGeminiCaller, type CallModel } from "@/lib/gemini";
import { checkText } from "@/lib/limits";
import { analyzePrd } from "@/lib/orchestrator";
import { agentOutputsSchema, type StreamEvent } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 300;

const bodySchema = z.object({ text: z.string(), previous: agentOutputsSchema.optional() });

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  // Requiring JSON stops other websites from posting here through a plain form.
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return fail("Send the PRD as JSON.", 415);
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("The request was not valid.", 400);

  const text = body.data.text.replace(/\r\n?/g, "\n");
  const problem = checkText(text);
  if (problem) return fail(problem, 400);

  let call: CallModel;
  try {
    call = createGeminiCaller();
  } catch (error) {
    if (error instanceof AgentError) return fail(error.message, 503);
    throw error;
  }

  const stop = new AbortController();
  const signal = AbortSignal.any([request.signal, stop.signal]);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: StreamEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        await analyzePrd({ prd: text, call, emit, previous: body.data.previous, signal });
      } catch (error) {
        if (!signal.aborted) {
          console.error("Analysis failed:", error);
          emit({ type: "error", message: "The analysis stopped unexpectedly. Try again." });
        }
      }
      try {
        controller.close();
      } catch {
        // The browser has already disconnected.
      }
    },
    cancel() {
      stop.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}
