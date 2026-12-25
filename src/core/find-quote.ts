import type { Span } from './rewrite/types.ts';

/** One character of the text as it is compared: small letters, straight quotation marks, plain hyphens. */
const PLAIN: Record<string, string> = {
  '“': '"',
  '”': '"',
  '„': '"',
  '«': '"',
  '»': '"',
  '’': "'",
  '‘': "'",
  '–': '-',
  '—': '-',
};

/**
 * The text with every run of white space as one space, and for each character the place it came from. The asterisks of bold type go, and so does the
 * space after a hyphen, because official texts break their lines inside "one-third".
 */
function flatten(text: string): { flat: string; at: number[] } {
  let flat = '';
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    const space = /\s/.test(c);
    if (c === '*' || (space && (flat === '' || /[ -]$/.test(flat)))) continue;
    const small = c.toLowerCase();
    flat += space ? ' ' : (PLAIN[c] ?? (small.length === 1 ? small : c));
    at.push(i);
  }
  return { flat, at };
}

/** A lone dash is how a model says that a text holds nothing on the point. */
export const hasWords = (quote: string): boolean => /[\p{L}\p{N}]/u.test(quote);

/**
 * Where these words stand in the text, whatever the line breaks, the capitals and the kind of quotation marks. An AI that quotes a text sometimes
 * quotes words that are not in it, and then this gives undefined. A quotation of several places, or with a word of the AI's own in it ("…", a semicolon,
 * brackets, more quotation marks), is looked for by its longest piece, and then by the others that are at least half as long.
 */
export function findQuote(text: string, quote: string): Span | undefined {
  const { flat, at } = flatten(text);
  const pieces = quote
    .split(/[…;()"“”«»]|\s\.\.\.\s|\s\[\.\.\.\]\s/)
    .map((p) => p.trim())
    .sort((a, b) => b.length - a.length);
  const long = pieces.filter((p) => p.length * 2 >= (pieces[0]?.length ?? 0));
  for (const words of [quote, ...long]) {
    const wanted = flatten(words).flat.trim();
    const from = hasWords(wanted) ? flat.indexOf(wanted) : -1;
    if (from < 0) continue;
    const [first, last] = [at[from] as number, at[from + wanted.length - 1] as number];
    return { from: first, to: last + 1, text: text.slice(first, last + 1) };
  }
  return undefined;
}
