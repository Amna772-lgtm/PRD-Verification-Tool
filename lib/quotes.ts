/** Checks in code that text an agent quotes really appears in the PRD. */

function normaliseChar(ch: string): string {
  if (/[‘’]/.test(ch)) return "'";
  if (/[“”]/.test(ch)) return '"';
  if (/[‐-―]/.test(ch)) return "-";
  if (/[\s*_`#|>]/.test(ch)) return " "; // whitespace and Markdown marks
  return ch.toLowerCase();
}

function normalise(text: string): { text: string; lines: number[] } {
  let out = "";
  const lines: number[] = [];
  let line = 1;
  for (const raw of text) {
    const ch = normaliseChar(raw);
    if (ch !== " " || (out !== "" && !out.endsWith(" "))) {
      out += ch;
      for (let i = 0; i < ch.length; i++) lines.push(line);
    }
    if (raw === "\n") line++;
  }
  return { text: out, lines };
}

export interface QuoteIndex {
  /** Line number where the quote starts, or null if it is not in the PRD. */
  find(quote: string): number | null;
}

export function buildQuoteIndex(prd: string): QuoteIndex {
  const source = normalise(prd);
  return {
    find(quote) {
      // Agents sometimes copy the line number prefix or shorten with an ellipsis.
      const parts = quote
        .replace(/^\s*\d+: /gm, "")
        .split(/\.{3}|…/)
        .map((p) => normalise(p).text.trim().replace(/^"|"$/g, ""))
        .filter(Boolean);
      if (parts.join("").length < 3) return null;
      let from = 0;
      let first: number | null = null;
      for (const part of parts) {
        const at = source.text.indexOf(part, from);
        if (at === -1) return null;
        first ??= source.lines[at];
        from = at + part.length;
      }
      return first;
    },
  };
}

export function addLineNumbers(text: string): string {
  return text
    .split("\n")
    .map((l, i) => `${i + 1}: ${l}`)
    .join("\n");
}
