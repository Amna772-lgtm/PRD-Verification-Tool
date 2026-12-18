import { ExtractError, extractFile } from "@/lib/extract";
import { MAX_FILE_BYTES } from "@/lib/limits";

export const runtime = "nodejs";

const fail = (error: string, status: number) => Response.json({ error }, { status });
const TOO_LARGE = "This file is larger than 4 MB. Upload a smaller file or paste the text.";

export async function POST(request: Request) {
  // Checked before reading the body; the extra allows for the form wrapper.
  if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES + 10_000) {
    return fail(TOO_LARGE, 413);
  }
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return fail("Choose a file to upload.", 400);
  if (file.size > MAX_FILE_BYTES) return fail(TOO_LARGE, 413);

  try {
    const text = await extractFile(file.name, new Uint8Array(await file.arrayBuffer()));
    return Response.json({ text });
  } catch (error) {
    if (error instanceof ExtractError) return fail(error.message, 422);
    throw error;
  }
}
