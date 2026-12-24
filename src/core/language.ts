/** Does the language label fit the letters? Codes from the IANA registry, scripts from Unicode. */
import registered from '../../data/language-codes.json';

const REGISTERED: ReadonlySet<string> = new Set(registered);

const SCRIPTS = [
  'Latin',
  'Devanagari',
  'Bengali',
  'Gurmukhi',
  'Gujarati',
  'Oriya',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Sinhala',
  'Arabic',
  'Hebrew',
  'Cyrillic',
  'Greek',
  'Armenian',
  'Georgian',
  'Ethiopic',
  'Thai',
  'Lao',
  'Myanmar',
  'Khmer',
  'Tibetan',
  'Thaana',
  'Ol_Chiki',
  'Meetei_Mayek',
  'Han',
  'Hiragana',
  'Katakana',
  'Hangul',
] as const;
export type Script = (typeof SCRIPTS)[number];
const LETTERS = SCRIPTS.map((script) => [script, new RegExp(`\\p{Script=${script}}`, 'gu')] as const);

/** Letters per script, most used first. */
export function scriptsOf(text: string): [script: Script, letters: number][] {
  return LETTERS.map(([script, pattern]): [Script, number] => [script, text.match(pattern)?.length ?? 0])
    .filter(([, letters]) => letters > 0)
    .sort((a, b) => b[1] - a[1]);
}

/** Scripts a language is written in. Languages that are not listed are not judged. */
const WRITTEN_IN: ReadonlyMap<string, readonly Script[]> = new Map(
  (
    [
      [['Devanagari'], 'hi mr ne sa bho mai mag doi brx hne raj gom'],
      [['Devanagari', 'Latin'], 'kok'],
      [['Gurmukhi', 'Arabic'], 'pa'],
      [['Bengali'], 'bn as'],
      [['Bengali', 'Meetei_Mayek'], 'mni'],
      [['Gujarati'], 'gu'],
      [['Oriya'], 'or'],
      [['Tamil'], 'ta'],
      [['Telugu'], 'te'],
      [['Kannada'], 'kn tcy'],
      [['Malayalam'], 'ml'],
      [['Sinhala'], 'si'],
      [['Ol_Chiki', 'Devanagari', 'Bengali', 'Oriya', 'Latin'], 'sat'],
      [['Arabic'], 'ar fa ur ps ug ckb'],
      [['Arabic', 'Devanagari'], 'sd ks'],
      [['Arabic', 'Latin'], 'ku ms ha'],
      [['Hebrew'], 'he iw yi'],
      [['Cyrillic'], 'ru uk be bg mk ky mn tg'],
      [['Cyrillic', 'Latin'], 'sr kk uz bs az cnr'],
      [['Greek'], 'el'],
      [['Armenian'], 'hy'],
      [['Georgian'], 'ka'],
      [['Ethiopic'], 'am ti'],
      [['Thai'], 'th'],
      [['Lao'], 'lo'],
      [['Myanmar'], 'my'],
      [['Khmer'], 'km'],
      [['Tibetan'], 'bo dz'],
      [['Thaana'], 'dv'],
      [['Han'], 'zh yue'],
      [['Hiragana', 'Katakana', 'Han'], 'ja'],
      [['Hangul', 'Han'], 'ko'],
      [
        ['Latin'],
        'en fr es pt de it nl pl cs sk sl hr ro hu fi sv no nb nn da is et lv lt sq tr id tl fil vi sw so rw rn ny sn zu xh af st tn ts ve ss nr yo ig ht ca eu gl mt ga cy rm lb mg sm to fj mi pap ln kg lg om aa wo ff bm ee tw ak pis tpi bi',
      ],
    ] as [Script[], string][]
  ).flatMap(([scripts, languages]) => languages.split(' ').map((l): [string, Script[]] => [l, scripts])),
);

/** The code people usually mean when they write in this script. */
const LIKELY: Partial<Record<Script, string>> = {
  Gurmukhi: 'pa',
  Bengali: 'bn or as',
  Gujarati: 'gu',
  Oriya: 'or',
  Tamil: 'ta',
  Telugu: 'te',
  Kannada: 'kn',
  Malayalam: 'ml',
  Sinhala: 'si',
  Hebrew: 'he',
  Greek: 'el',
  Thai: 'th',
  Khmer: 'km',
  Myanmar: 'my',
  Hangul: 'ko',
  Devanagari: 'hi, mr or ne',
  Arabic: 'ar, ur or fa',
  Lao: 'lo',
  Armenian: 'hy',
  Georgian: 'ka',
  Ethiopic: 'am or ti',
};

export const primary = (tag: string): string => tag.toLowerCase().split('-')[0] as string;
export const isRegistered = (tag: string): boolean =>
  primary(tag).length !== 2 || REGISTERED.has(primary(tag));

export interface TagProblem {
  problem: 'unknown-code' | 'script';
  found?: Script;
  suggest?: string;
}

/** Undefined when the label fits, or when there are too few letters or the language is not in the table. */
export function checkTag(tag: string, text: string): TagProblem | undefined {
  const found = scriptsOf(text);
  const top = found[0]?.[0];
  const suggest = top && LIKELY[top];
  if (!isRegistered(tag)) return { problem: 'unknown-code', found: top, suggest };
  const expected = WRITTEN_IN.get(primary(tag));
  const letters = found.reduce((sum, [, n]) => sum + n, 0);
  if (!expected || !top || letters < 12) return undefined;
  const fitting = found.filter(([s]) => expected.includes(s)).reduce((sum, [, n]) => sum + n, 0);
  return fitting / letters < 0.5 ? { problem: 'script', found: top, suggest } : undefined;
}

/** Scripts one language of alerts dominates, for guessing the language of pasted text. */
export const languageOfScript = (script: Script): string | undefined =>
  script === 'Bengali' ? 'bn' : /^[a-z]{2}$/.test(LIKELY[script] ?? '') ? LIKELY[script] : undefined;

/** Letters a part needs before it counts as a second language. "SDMA" under a Hindi text does not. */
const ENOUGH = 20;

/**
 * Pasted text that holds two languages, cut where the letters change. One piece when it holds one. Short bits, such as
 * a number or an agency in Latin letters, stay with the words before them.
 */
export function splitByScript(text: string): string[] {
  if (scriptsOf(text).filter(([, letters]) => letters >= ENOUGH).length < 2) return [text];
  const runs: { script: Script | undefined; text: string }[] = [];
  for (const [piece] of text.matchAll(/[^\n।.!?|]*[\n।.!?|]+\s*|[^\n।.!?|]+$/g)) {
    const [top] = scriptsOf(piece);
    const last = runs.at(-1);
    if (last && (!top || top[1] < ENOUGH || top[0] === last.script)) last.text += piece;
    else runs.push({ script: top?.[0], text: piece });
  }
  const parts = new Map<Script | undefined, string>();
  for (const run of runs) {
    // A short start, such as an office in Latin letters, belongs to what follows.
    const script = run.script && (scriptsOf(run.text)[0]?.[1] ?? 0) >= ENOUGH ? run.script : undefined;
    parts.set(script, (parts.get(script) ?? '') + run.text);
  }
  const loose = parts.get(undefined) ?? '';
  parts.delete(undefined);
  const texts = [...parts.values()];
  if (texts.length < 2) return [text];
  return texts.map((t, k) => (k === 0 ? loose + t : t).trim());
}

/** Does the table know how this language is written? Used by the proof, which checks the table against the registry. */
export const scriptsFor = (tag: string): readonly Script[] | undefined => WRITTEN_IN.get(primary(tag));
