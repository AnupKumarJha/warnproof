/** What `warnproof names` prints. Pure, like `report.ts`. */
import {
  checkAlertNames,
  explainName,
  type InterfaceLanguage,
  NAMES_AS_OF,
  NAMES_NOTES,
  type NamesReport,
} from '../core/index.ts';
import { printable } from './report.ts';

interface Named extends NamesReport {
  readonly file: string;
}

const COUNTS: Record<InterfaceLanguage, (mend: number, ask: number, used: number) => string> = {
  en: (mend, ask, used) => `${mend} to mend, ${ask} to ask, ${used} in use.`,
  hi: (mend, ask, used) => `${mend} सुधारने हैं, ${ask} पूछने हैं, ${used} इस्तेमाल में हैं।`,
};
const LINE: Record<InterfaceLanguage, string> = { en: 'line', hi: 'पंक्ति' };

/** Files that are named together are read as one program: a new name in one of them counts for all. */
export function checkFiles(files: readonly { file: string; text: string }[]): Named[] {
  const known = new Set(files.flatMap(({ text }) => checkAlertNames(text).names.map((n) => n.name)));
  return files.map(({ file, text }) => ({ file, ...checkAlertNames(text, known) }));
}

/** 0: nothing to mend. 1: an old name whose new one is missing. With `strict`, a question counts too. */
export const namesExitCode = (reports: readonly NamesReport[], strict = false): 0 | 1 =>
  reports.some((r) => r.names.some((n) => n.weight === 'mend' || (strict && n.weight === 'ask'))) ? 1 : 0;

export function namesReport(reports: readonly Named[], language: InterfaceLanguage = 'en'): string {
  const notes = NAMES_NOTES[language];
  const blocks = reports.map(({ file, names }) => {
    // The names that are in use are counted and not listed: a program can hold a hundred.
    const shown = names.filter((n) => n.state !== 'today');
    const width = Math.max(0, ...shown.map((n) => n.name.length));
    const count = (weight: string | undefined) => names.filter((n) => n.weight === weight).length;
    return [
      printable(file),
      '',
      ...shown.map((n) => {
        const lines = `${LINE[language]} ${n.lines.slice(0, 5).join(', ')}${n.lines.length > 5 ? ' …' : ''}`;
        return `  ${(n.weight ?? 'fine').padEnd(5)} ${printable(n.name).padEnd(width)}  ${explainName(n, language)} (${lines})`;
      }),
      ...(shown.length ? [''] : []),
      names.length ? COUNTS[language](count('mend'), count('ask'), count(undefined)) : notes.none,
    ].join('\n');
  });
  return [...blocks, notes.limits].join('\n\n');
}

/** The whole result, with each finding explained, for another program. */
export const namesData = (reports: readonly Named[], language: InterfaceLanguage = 'en') => ({
  namesAsOf: NAMES_AS_OF,
  files: reports.map(({ file, names, others }) => ({
    file,
    names: names.map((n) => ({ ...n, explanation: explainName(n, language) })),
    notInIt: others,
  })),
  notChecked: [NAMES_NOTES[language].limits],
});
