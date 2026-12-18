import { extname } from "node:path";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

/** An error whose message can be shown to the user. */
export class ExtractError extends Error {}

export async function extractFile(name: string, bytes: Uint8Array): Promise<string> {
  const type = extname(name).toLowerCase();
  let text: string;
  try {
    switch (type) {
      case ".txt":
      case ".md":
        text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        break;
      case ".docx":
        text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
        break;
      case ".pdf": {
        const pdf = await getDocumentProxy(bytes);
        text = (await extractText(pdf, { mergePages: false })).text.join("\n\n");
        break;
      }
      default:
        throw new ExtractError("This file type is not supported. Use PDF, DOCX, TXT or MD.");
    }
  } catch (error) {
    if (error instanceof ExtractError) throw error;
    throw new ExtractError(
      "This file could not be read. It may be damaged or password-protected. Try pasting the text instead.",
    );
  }
  text = text.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!text) {
    throw new ExtractError(
      type === ".pdf"
        ? "No text was found in this PDF. It is probably a scan. Paste the text instead."
        : "This file is empty.",
    );
  }
  return text;
}
