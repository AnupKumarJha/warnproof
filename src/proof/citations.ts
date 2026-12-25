/** Every place in somebody else's publication that the proof page and the rules page send a reader to. */
import { everyRule } from '../core/wording/rules.ts';
import { groups } from './checks.ts';

export interface Citation {
  id: string;
  url: string;
  where: string;
  /** Words we present as those of the source. */
  quotes: string[];
}

const quoted = (text: string): string[] => [...text.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? '');

export const citations = (): Citation[] => [
  ...groups
    .flatMap((g) => g.checks)
    .filter((c) => !c.source.own)
    .map((c) => ({ id: c.id, url: c.source.url, where: c.source.where, quotes: quoted(c.source.where) })),
  ...everyRule()
    .filter((r) => r.url)
    .map((r) => ({ id: `rule: ${r.text}`, url: r.url, where: r.where, quotes: [r.text] })),
];

/** One line per citation. The lines that were looked up are stored, so that a changed one is noticed without the sources. */
export const citationLines = (): string[] => citations().map((c) => [c.id, c.where, c.url].join(' | '));
