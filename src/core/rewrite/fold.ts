/** One spelling for comparing, with every position kept. */
import { latinDigits } from '../digits.ts';
import type { Span } from './types.ts';

const PLAIN: Record<string, string> = {
  '’': "'",
  '‘': "'",
  '“': '"',
  '”': '"',
  '\u00a0': ' ',
  '\u202f': ' ',
  '\u2009': ' ',
  '−': '-',
  '‑': '-',
};

/** Lower case, Latin letters without accents, plain quotes and spaces, 0 to 9. As long as the text it came from. */
export const fold = (text: string): string =>
  latinDigits(text)
    .replace(/[^\n -~]/gu, (c) => {
      const plain = PLAIN[c];
      if (plain) return plain;
      if (!/\p{Script=Latin}/u.test(c)) return c;
      const base = c.normalize('NFD')[0] ?? c;
      return base.length === c.length ? base : c;
    })
    .replace(/[A-Z]/g, (c) => c.toLowerCase());

/** The edges of a word in any script. `\b` knows Latin letters only. */
export const START = '(?<![\\p{L}\\p{M}\\p{N}])';
export const END = '(?![\\p{L}\\p{M}\\p{N}])';
export const word = (words: string, flags = 'gu'): RegExp => new RegExp(`${START}(?:${words})${END}`, flags);

export const spanOf = (text: string, from: number, to: number): Span => ({
  from,
  to,
  text: text.slice(from, to),
});

export const overlaps = (a: { from: number; to: number }, b: { from: number; to: number }): boolean =>
  a.from < b.to && b.from < a.to;

/** The text with some stretches blanked out, as long as before, so that a time is not read again as a number. */
export function without(text: string, spans: readonly { from: number; to: number }[]): string {
  let out = text;
  for (const { from, to } of spans)
    out = out.slice(0, from) + out.slice(from, to).replace(/[^\n]/g, '\u0001') + out.slice(to);
  return out;
}
