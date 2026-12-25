/** What `warnproof rewrite` prints. Pure, like `report.ts`. */
import {
  explainFact,
  FACT_NAMES,
  type InterfaceLanguage,
  languageName,
  REWRITE_NOTES,
  type RewriteReport,
} from '../core/index.ts';
import { printable } from './report.ts';

const COUNTS: Record<InterfaceLanguage, (mend: number, ask: number, kept: number) => string> = {
  en: (mend, ask, kept) => `${mend} to mend, ${ask} to ask, ${kept} kept.`,
  hi: (mend, ask, kept) => `${mend} सुधारने हैं, ${ask} पूछने हैं, ${kept} वैसे ही हैं।`,
};

/** Could both texts be read at all? */
export const unreadable = (report: RewriteReport): boolean => !report.official.text || !report.rewrite.text;

/** 0: nothing to mend. 1: something changed or added. With `strict`, a question counts too. */
export const rewriteExitCode = ({ facts }: RewriteReport, strict = false): 0 | 1 =>
  facts.some((f) => f.weight === 'mend' || (strict && f.weight === 'ask')) ? 1 : 0;

export function rewriteReport(
  official: string,
  rewrite: string,
  report: RewriteReport,
  language: InterfaceLanguage = 'en',
): string {
  const notes = REWRITE_NOTES[language];
  const names = report.facts.map((f) => FACT_NAMES[f.kind][language]);
  const width = Math.max(0, ...names.map((n) => n.length));
  const lines = report.facts.map((f, k) => {
    const mark = (f.weight ?? 'kept').padEnd(5);
    return `  ${mark} ${(names[k] ?? '').padEnd(width)}  ${printable(explainFact(f, language))}`;
  });
  const count = (weight: string | undefined) => report.facts.filter((f) => f.weight === weight).length;
  return [
    `${printable(official)} > ${printable(rewrite)}`,
    ...(report.reach === 'digits' ? [notes.digits(languageName(report.rewrite.language, language))] : []),
    ...report.official.faults.slice(0, 3).map((f) => `  ${printable(f.message)}`),
    ...(report.rewrite.notes.length ? ['', notes.aside(report.rewrite.notes.length)] : []),
    ...report.rewrite.notes.map(({ text }) => `  > ${printable(text.replace(/\s+/g, ' ')).slice(0, 90)}`),
    '',
    ...lines,
    '',
    COUNTS[language](count('mend'), count('ask'), count(undefined)),
    ...(report.reach === 'full' && report.notJudged.length
      ? [notes.notJudged(report.notJudged.map((k) => FACT_NAMES[k][language]).join(', '))]
      : []),
    notes.short,
    notes.limits,
  ].join('\n');
}

/** The whole result, with each finding explained, for another program. */
export const rewriteData = (
  official: string,
  rewrite: string,
  report: RewriteReport,
  language: InterfaceLanguage = 'en',
) => ({
  files: { official, rewrite },
  ...report,
  facts: report.facts.map((f) => ({ ...f, explanation: explainFact(f, language) })),
  notCompared: [REWRITE_NOTES[language].limits],
});
