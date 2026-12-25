/**
 * Rewrites written by hand, sentence by sentence, and the same ones with one slip each: three rounds of forty and a fourth
 * of forty in English and twenty in Spanish, each on alerts drawn by a new seed. Each round was committed before the rules
 * had seen it, and then run once. After each of the first three, rules were mended, so those test nothing any more. After
 * the fourth, rules were mended with the rewrites of six AI models (study/rewrites). That also took away the fourth round's one
 * mark on a right Spanish text ("entre el mediodía y las primeras horas de la noche"), so its first run is given beside it.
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

export async function handRun(
  alerts: () => Promise<UsAlert[]>,
  round = 4,
  only?: 'en' | 'es',
): Promise<HandCase[]> {
  const byId = new Map((await alerts()).map((a) => [a.id, a]));
  return cases
    .filter((c) => c.round === round && (!only || c.language === only))
    .map(({ alert: id, language, right, slip }) => {
      const alert = byId.get(id) as UsAlert;
      const kind = slip.kind as FactKind;
      const wrong = right.replace(slip.from, slip.to);
      const read = (text: string) => compareRewrite(toCap(alert), text, { language }).facts;
      const before = read(right);
      const after = read(wrong);
      const more = (weights: string[]) => {
        const counts = (f: Fact) =>
          (LOOK[kind] ?? [kind]).includes(f.kind) && weights.includes(f.weight ?? '');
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
