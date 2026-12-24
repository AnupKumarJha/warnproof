/** The one judgement in the tool: do these words tell a reader something to do? English and Hindi only. */
import { primary } from '../language.ts';
import { actionsEnglish } from './english.ts';
import { actionsHindi } from './hindi.ts';

export { looksEnglish } from './english.ts';

export interface Found {
  /** action: a person could do it now. general: "take care", "follow the guidelines". unneeded: "no need to leave". */
  kind: 'action' | 'general' | 'unneeded';
  from: number;
  to: number;
  text: string;
}

export type JudgedLanguage = 'en' | 'hi';

/** The two languages the rules were written and tested for. */
export function judgedLanguage(tag: string): JudgedLanguage | undefined {
  const language = primary(tag);
  return language === 'en' || language === 'hi' ? language : undefined;
}

/**
 * Every instruction found in the text, in the order of the scripts. A block may mix languages, so each script is read
 * with its own list. Undefined means nobody has taught the tool this language; an empty list means nothing was found.
 */
export function findActions(text: string, language: string): Found[] | undefined {
  if (!judgedLanguage(language)) return undefined;
  const devanagari = /\p{Script=Devanagari}/u.test(text);
  const latin = /[A-Za-z]{3}/.test(text);
  return [...(devanagari ? actionsHindi(text) : []), ...(latin ? actionsEnglish(text) : [])];
}
