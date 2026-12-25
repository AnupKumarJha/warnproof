import type { Fact } from '../../core/index.ts';

export type Side = 'official' | 'rewrite';

/** The text cut where a mark begins or ends, with the facts each piece belongs to. */
export function pieces(text: string, facts: readonly Fact[], side: Side) {
  const edges = new Set([0, text.length]);
  for (const f of facts) for (const s of f[side]) edges.add(s.from).add(s.to);
  const cuts = [...edges].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((from, k) => {
    const to = cuts[k + 1] as number;
    const of = facts.flatMap((f, n) => (f[side].some((s) => s.from <= from && s.to >= to) ? [n] : []));
    return { from, words: text.slice(from, to), of };
  });
}
