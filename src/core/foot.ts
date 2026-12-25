/** What the foot of a proof says once nothing is left to look at, and why it may say it. */
import { checksThatApply, concerns } from './proofread.ts';
import type { CheckOutcome, Mark } from './types.ts';
import type { FootWords } from './wording/foot.ts';

type Checked = { marks: readonly Mark[]; outcomes: readonly CheckOutcome[] };

export interface Verdict {
  /** Marks to mend or to answer on this sheet that nobody has dealt with. */
  left: number;
  /** Marks a person let stand, in any language. They are settled, but the alert is not free of marks. */
  stood: number;
  /** The other languages, each with what is left there and how many checks could not be made. */
  others: { info: number; left: number; skipped: number }[];
  /** Checks that could not be made on this sheet. */
  skipped: number;
  /** How many of the fourteen had something to look at, in the whole alert. */
  apply: number;
  /** No language of the alert has a mark to mend or a question. Only then may a sheet say that no problem was found. */
  clean: boolean;
}

/** What may be said at the foot of one sheet. An alert goes out whole, so this looks at every language in it. */
export function verdictOn(
  proof: Checked,
  block: number,
  settled: (mark: Mark) => boolean = () => false,
): Verdict {
  const pressing = proof.marks.filter((m) => m.weight !== 'note');
  const leftOn = (k: number) => pressing.filter((m) => concerns(m, k) && !settled(m)).length;
  const skippedOn = (k: number) =>
    proof.outcomes.filter((o) => o.info === k && o.outcome === 'not judged').length;
  const blocks = [...new Set(proof.outcomes.map((o) => o.info))];
  return {
    left: leftOn(block),
    stood: pressing.filter(settled).length,
    others: blocks
      .filter((k) => k !== block)
      .map((k) => ({ info: k, left: leftOn(k), skipped: skippedOn(k) })),
    skipped: skippedOn(block),
    apply: checksThatApply(proof.outcomes),
    clean: pressing.length === 0,
  };
}

/** What the foot of a sheet with nothing left on it says. It never calls the alert clean while another language is not. */
export function footing(
  verdict: Verdict,
  block: number,
  names: readonly string[],
  fileOdd: boolean,
  t: FootWords,
): string[] {
  const here = names[block] ?? '';
  const waiting = verdict.others.filter((o) => o.left > 0);
  const blind = verdict.others.filter((o) => o.left === 0 && o.skipped > 0);
  const lines: string[] = [];
  if (waiting.length) {
    const others = waiting.map((o) => t.inLanguage(o.left, names[o.info] ?? '')).join(', ');
    lines.push(`${verdict.stood ? t.nothingLeftIn(here) : t.nothingIn(here)} ${others}${t.fullStop}`);
    if (verdict.skipped) lines.push(t.partlyIn(verdict.skipped, here));
  } else if (verdict.stood) {
    lines.push(t.letStand(verdict.stood));
    if (verdict.skipped) lines.push(t.partlyHere(verdict.skipped));
  } else if (fileOdd) {
    lines.push(t.cleanWords);
    if (verdict.skipped) lines.push(t.partlyHere(verdict.skipped));
  } else if (verdict.skipped) lines.push(t.partly(verdict.skipped));
  else if (blind.length) lines.push(t.nothingIn(here));
  else lines.push(t.clean(verdict.apply));
  if (fileOdd && !lines.includes(t.cleanWords)) lines.push(t.fileOdd);
  return [...lines, ...blind.map((o) => t.partlyIn(o.skipped, names[o.info] ?? ''))];
}

/** The same for a whole alert without marks to mend or questions, where no sheet is in front of the reader. */
export function footingOfAlert(
  proof: Checked,
  names: readonly string[],
  fileOdd: boolean,
  t: FootWords,
): string[] {
  const verdicts = names.map((_, k) => verdictOn(proof, k));
  const whole = verdicts.findIndex((v) => v.skipped === 0);
  const block = Math.max(whole, 0);
  if (whole >= 0 || names.length === 1) return footing(verdicts[block] as Verdict, block, names, fileOdd, t);
  // "Here" would leave open which language is meant.
  return [
    ...(fileOdd ? [t.cleanWords] : []),
    ...new Set(verdicts.map((v, k) => t.partlyIn(v.skipped, names[k] ?? ''))),
  ];
}
