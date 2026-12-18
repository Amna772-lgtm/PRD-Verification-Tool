export const MIN_WORDS = 50;
export const MAX_CHARS = 100_000;
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Returns a message for the user, or null when the text can be analysed. */
export function checkText(text: string): string | null {
  const words = countWords(text);
  if (words === 0) return "Paste or upload a PRD first.";
  if (words < MIN_WORDS) {
    return `This text has ${words} ${words === 1 ? "word" : "words"}. A PRD needs at least ${MIN_WORDS} words to be assessed.`;
  }
  if (text.length > MAX_CHARS) {
    return `This text has ${text.length.toLocaleString("en-US")} characters. The limit is ${MAX_CHARS.toLocaleString("en-US")}.`;
  }
  return null;
}
