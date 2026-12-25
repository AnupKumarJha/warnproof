/**
 * Forty rewrites written by hand, and the same forty with one slip each. They were written after the rules had been
 * mended and stored before the rules had seen them, so no rule was fitted to them. Nothing in them comes from a program.
 */
import cases from '../../data/rewrite/hand-written.json';
import { compareRewrite, type Fact, type FactKind } from '../core/index.ts';
import { toCap, type UsAlert } from './pairs.ts';

export interface HandCase {
  alert: UsAlert;
  language: string;
  kind: FactKind;
  right: string;
  wrong: string;
  /** What is marked "to mend" in the right one. Every one of these is a mark for nothing. */
  marked: Fact[];
  /** What became of the slip. marked: "to mend". asked: only a question more than in the right one. */
  result: 'marked' | 'asked' | 'missed';
}

/** A slip in the end may be shown as an end or as another time. */
const LOOK: Partial<Record<FactKind, FactKind[]>> = { end: ['end', 'time'] };

export async function handRun(alerts: () => Promise<UsAlert[]>): Promise<HandCase[]> {
  const byId = new Map((await alerts()).map((a) => [a.id, a]));
  return cases.map(({ alert: id, language, right, slip }) => {
    const alert = byId.get(id) as UsAlert;
    const kind = slip.kind as FactKind;
    const wrong = right.replace(slip.from, slip.to);
    const read = (text: string) => compareRewrite(toCap(alert), text, { language }).facts;
    const before = read(right);
    const after = read(wrong);
    const more = (weights: string[]) => {
      const counts = (f: Fact) => (LOOK[kind] ?? [kind]).includes(f.kind) && weights.includes(f.weight ?? '');
      return after.filter(counts).length > before.filter(counts).length;
    };
    return {
      alert,
      language,
      kind,
      right,
      wrong,
      marked: before.filter((f) => f.weight === 'mend'),
      result: more(['mend']) ? 'marked' : more(['mend', 'ask']) ? 'asked' : 'missed',
    };
  });
}
